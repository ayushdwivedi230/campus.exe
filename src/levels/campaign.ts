import { catalog as registry } from "../live/releases";
import { checked, manifestErrors } from "../content/validation";
import { adapt } from "../content/adapter";
import { installedLevel } from "../live/releases";
import { dailyChallenge, dailyVariant, seedOf } from "../live/runs";
import type { Level } from "../core/model";
const errors = manifestErrors(registry);
if (errors.length) throw Error(errors.join("\n"));
export const floor = 341;
const query = new URLSearchParams(
  typeof location === "undefined" ? "" : location.search,
);
export const authoring =
  import.meta.env.DEV || import.meta.env.VITE_CONTENT_EDITOR === "1";
const releasePreview = query.has("releasePreview");
export const preview = releasePreview || (authoring && query.has("playtest"));
const requested = query.get("level");
const chapters = registry.chapters
  .filter((c) => c.enabled && c.availability === "free")
  .sort((a, b) => a.order - b.order);
const track =
  chapters.find((c) => c.levels.includes(requested ?? ""))?.track ??
  chapters.find((c) => c.track === query.get("track"))?.track ??
  "campaign";
export const runMode = query.has("daily")
  ? "daily"
  : query.has("speedrun")
    ? "speedrun"
    : query.has("new")
      ? "new"
      : "story";
export const dailyDate = new Date().toISOString().slice(0, 10);
const dayParam = query.get("day");
export const challengeDay =
  dayParam &&
  /^\d{4}-\d{2}-\d{2}$/.test(dayParam) &&
  Number.isFinite(Date.parse(dayParam))
    ? dayParam
    : dailyDate;
export const daily = dailyChallenge(challengeDay);
export const speedScope = query.get("scope") ?? "chapter";
export const speedRandom = query.get("events") === "on";
export const speedSeed = seedOf(
  query.get("seed")?.slice(0, 40) || "campus-speedrun-v1",
);
const storyTracks = ["school", "college", "life", "reality"];
const timedChapters =
  speedScope === "campaign"
    ? storyTracks.flatMap((t) => chapters.filter((c) => c.track === t))
    : chapters.filter(
        (c) =>
          c.track === track &&
          (speedScope !== "chapter" ||
            !query.has("chapter") ||
            c.id === query.get("chapter")),
      );
const speedLevels =
  speedScope === "level" &&
  requested &&
  chapters.some((c) => c.levels.includes(requested))
    ? [requested]
    : timedChapters.flatMap((c) => c.levels);
export const levelIds =
  runMode === "daily"
    ? [daily.level]
    : runMode === "speedrun"
      ? speedLevels.length
        ? speedLevels
        : chapters.filter((c) => c.track === track).flatMap((c) => c.levels)
      : preview
        ? ["editor-preview"]
        : chapters.filter((c) => c.track === track).flatMap((c) => c.levels);
export const preferred =
  runMode === "speedrun" ? 0 : Math.max(0, levelIds.indexOf(requested ?? ""));
export const timedCategory = [
  runMode === "daily" ? "daily-v1" : "speed-v1",
  runMode === "daily" ? challengeDay : speedScope,
  speedRandom ? "events" : "standard",
  runMode === "daily" ? daily.seed : speedSeed,
  ...levelIds.map(
    (id) => id + "@" + registry.levels.find((l) => l.id === id)?.version,
  ),
].join("/");
const attempt =
  query.get("attempt")?.match(/^[a-z0-9-]{1,40}$/)?.[0] ?? "initial";
export const timedAttempt = seedOf(timedCategory).toString(36) + "-" + attempt;
export function restartRun() {
  const next = new URL(location.href);
  next.searchParams.set("attempt", crypto.randomUUID());
  next.searchParams.delete("panel");
  location.assign(next);
}
export const saveSlot = preview
  ? "draft-play"
  : runMode === "daily"
    ? "daily-" + timedAttempt
    : runMode === "speedrun"
      ? "speedrun-" + timedAttempt
      : runMode === "new"
        ? "new-" +
          (query.get("new")?.match(/^[a-z0-9]{1,15}$/)?.[0] ?? "1") +
          "-" +
          track
        : track === "campaign"
          ? "save"
          : "track-" + track;
export const levels: Level[] = Array(levelIds.length);
export async function loadLevel(i: number) {
  if (levels[i]) return levels[i];
  const id = levelIds[i];
  if (releasePreview) {
    const draft = JSON.parse(
      sessionStorage.getItem("campus.release-preview") ?? "null",
    );
    if (!draft || manifestErrors(draft.catalog).length)
      throw Error("Open a validated draft from the publishing desk");
    return (levels[i] = adapt(
      checked(draft.level, draft.catalog),
      draft.catalog,
    ));
  }
  const raw = preview
    ? JSON.parse(sessionStorage.getItem("campus.playtest") ?? "null")
    : ((await installedLevel(id)) ??
      (await fetch("./content/levels/" + id + ".json").then((r) => {
        if (!r.ok) throw Error("Level unavailable: " + id);
        return r.json();
      })));
  const d = checked(raw, registry);
  if (
    !preview &&
    (d.id !== id ||
      !registry.levels.some(
        (e) =>
          e.id === id && e.version === d.version && e.chapter === d.chapter,
      ))
  )
    throw Error("Level manifest mismatch: " + id);
  if (runMode === "daily")
    return (levels[i] = adapt(checked(dailyVariant(d, daily.seed), registry)));
  if (runMode === "speedrun") d.seed = (speedSeed ^ seedOf(id)) >>> 0;
  return (levels[i] = adapt(d));
}
