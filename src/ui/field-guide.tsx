import { useEffect, useState } from "react";
import {
  catalog as registry,
  installedLevel,
  releases,
  installedArtwork,
} from "../live/releases";
import { recordBook, unlocked } from "../content/progression";
import { markBooted, read, sessionValue, write } from "../core/storage";
import { loadSettings } from "../core/settings";
import { characterPath } from "./character-path";
import { WardrobeControls } from "./wardrobe-controls";
import { clockText, fieldRecords } from "./field-records";
import {
  AccountDesk,
  ExtrasWardrobe,
  PublishingDesk,
  ReleaseDesk,
  RunDesk,
  StreamDesk,
  TrophyShelf,
} from "./live-desks";
import type { DocumentLevel } from "../content/types";
import { dailyChallenge } from "../live/runs";
import "./field-guide.css";

const chapters = registry.chapters
  .filter((c) => c.enabled)
  .sort((a, b) => a.order - b.order);
const covers: Record<string, string> = {
  school: "school",
  college: "college",
  life: "life",
  reality: "reality",
  campaign: "school",
  electives: "college",
};
const chapterArt = (track: string) =>
  "./art/field-" + (covers[track] ?? "school") + ".webp";
const human = (id: string) =>
  id
    .split("-")
    .map((v) => v.charAt(0).toUpperCase() + v.slice(1))
    .join(" ");
const day = () => new Date().toISOString().slice(0, 10);

type LevelCard = {
  title: string;
  difficulty: string;
  items: number;
  secrets: number;
  optional: number;
  rewards: string[];
  boss?: string;
  version: string;
  prerequisites: string[];
  portrait?: string;
};
const titles: Record<string, string> = {
  "academic-comeback": "Academic Comeback",
  "bhoot-bhi-tere-se-pareshan-hai": "Bhoot bhi tere se pareshan hai",
  "college-chapter-cleared": "Internal Marks Restored",
};
const jabs = [
  "Attendance check. You still owe me 0.01%.",
  "Don’t click me. Click your assignments.",
  "Present? Honestly, that’s a first.",
];

export function FieldGuide({ page = "home" }: { page?: string }) {
  const [settings, setSettings] = useState(loadSettings);
  const [clock, setClock] = useState("07:49"),
    [jab, setJab] = useState(-1);
  const [reaction, react] = useState(""),
    [boot, setBoot] = useState(!sessionValue("booted"));
  const [index, setIndex] = useState<Record<string, LevelCard>>({});
  const [selectedCover, setSelectedCover] = useState("");
  const [selected, setSelected] = useState(
    () =>
      new URLSearchParams(location.search).get("chapter") ??
      "school-is-not-normal",
  );
  const book = recordBook(),
    marks = fieldRecords();

  const selectedChapter =
    chapters.find((c) => c.id === selected) ?? chapters[0];
  const last = read("last-play", "");
  const continueUrl =
    last.startsWith("?") && !last.startsWith("??")
      ? last
      : read("save", null)
        ? "?play=1"
        : "?track=school";
  useEffect(() => {
    if (page === "campaigns")
      void fetch("./content/field-guide.json")
        .then((r) => (r.ok ? r.json() : {}))
        .then(async (index: Record<string, LevelCard>) => {
          const bonus = await Promise.allSettled(
            releases()
              .flatMap((pack) => pack.levels)
              .map(async ({ id }) => {
                const level = (await installedLevel(id)) as DocumentLevel;
                const node: LevelCard = {
                  title: level.title,
                  difficulty: level.difficulty,
                  version: level.version,
                  prerequisites: level.prerequisites,
                  items: level.entities.filter((e) => e.kind === "item").length,
                  secrets: level.entities.filter((e) => e.kind === "secret")
                    .length,
                  optional: level.objectives.filter((g) => g.optional).length,
                  rewards: level.rewards,
                };
                return [id, node] as const;
              }),
          );
          setIndex({
            ...index,
            ...Object.fromEntries(
              bonus.flatMap((result) =>
                result.status === "fulfilled" ? [result.value] : [],
              ),
            ),
          });
        })
        .catch(() => {});
  }, [page]);
  useEffect(() => {
    if (page !== "home") return;
    const start = setTimeout(() => {
      setBoot(false);
      markBooted();
    }, 680);
    const time = setInterval(
      () =>
        setClock(
          "07:" + String(42 + Math.floor(Math.random() * 18)).padStart(2, "0"),
        ),
      6000,
    );
    return () => {
      clearTimeout(start);
      clearInterval(time);
    };
  }, [page]);
  useEffect(() => {
    if (page !== "campaigns") return;
    let cancelled = false;
    let objectUrl = "";
    setSelectedCover("");
    void installedArtwork(selectedChapter.thumbnail)
      .then((blob) => {
        if (!cancelled && blob) {
          objectUrl = URL.createObjectURL(blob);
          setSelectedCover(objectUrl);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [page, selectedChapter]);
  const mode = settings.highContrast ? " contrast" : "";
  if (page === "home")
    return (
      <main
        className={"title-room" + mode + (settings.reduced ? " still" : "")}
      >
        <div className="room-illustration" aria-hidden="true" />
        <a className="title-emblem" href="?library=1" aria-label="Campaign map">
          <img src="./art/campus-mark.webp" alt="" />
        </a>
        <div className="title-copy">
          <p className="title-subtitle">Reality Is Glitched</p>
          <h1>
            Campus<span>.exe</span>
          </h1>
          <nav aria-label="Main menu" className="title-actions">
            <a
              className="ink-primary"
              href={continueUrl}
              onFocus={() => react("Ready?")}
              onMouseEnter={() => react("Ready?")}
            >
              Continue <b>↵</b>
            </a>
            <a
              href={"?new=" + Date.now().toString(36) + "&level=late-again"}
              onFocus={() => react("First bell!")}
              onMouseEnter={() => react("First bell!")}
            >
              New Game
            </a>
            <a href="?library=1">Campaigns</a>
            <a
              href={"?daily=1&level=" + dailyChallenge(day()).level}
              title={"Daily level for " + day()}
            >
              Daily Chaos
            </a>
            <a href="?front=speedrun">Speedrun</a>
            <a href="?front=locker">Locker</a>
            <a href="?front=achievements">Achievements</a>
            <a href={continueUrl + "&panel=settings"}>Settings</a>
            <a href="?front=credits">Credits</a>
          </nav>
          <nav className="title-extras" aria-label="Extra desks">
            <a href="?front=releases">Extra Detention</a>
            <a href="?front=stream">Streamer Desk</a>
            <a href="?front=account">Cloud Saves</a>
          </nav>
        </div>
        <button
          className="classroom-clock"
          onClick={() => setClock(clock === "07:59" ? "07:42" : "07:59")}
          aria-label={"Classroom clock " + clock}
        >
          {clock}
        </button>
        <button
          className="hall-ghost"
          onClick={() => setJab((jab + 1) % jabs.length)}
          aria-label="Talk to the Attendance Ghost"
        >
          <img src={characterPath("attendance-ghost", "sprite")} alt="" />
        </button>
        <img
          className={"hall-player" + (reaction ? " react" : "")}
          src={characterPath("backbencher", "sprite")}
          alt=""
        />
        {reaction && (
          <span className="hall-reaction" aria-hidden="true">
            {reaction}
          </span>
        )}
        {!settings.reduced && (
          <img
            className="hall-bro"
            src={characterPath("bro-exe", "sprite")}
            alt=""
          />
        )}
        {jab >= 0 && (
          <p className="ghost-line" role="status">
            {jabs[jab]}
          </p>
        )}
        {boot && !settings.reduced && (
          <button
            className="ink-boot"
            onClick={() => setBoot(false)}
            aria-label="Skip boot animation"
          >
            <img src="./art/campus-mark.webp" alt="" />
            <span>Opening the register…</span>
          </button>
        )}
      </main>
    );
  const back = (
    <a className="ink-back" href="./">
      ← Title screen
    </a>
  );
  return (
    <main className={"field-book" + mode}>
      <header className="field-title">
        {back}
        <h1>{page === "campaigns" ? "Campaigns" : human(page)}</h1>
      </header>
      {page === "speedrun" && <RunDesk />}
      {page === "daily" && <RunDesk daily />}
      {page === "releases" && <ReleaseDesk />}
      {page === "account" && <AccountDesk />}
      {page === "stream" && <StreamDesk />}
      {page === "publishing" && <PublishingDesk />}
      {page === "campaigns" && (
        <>
          <nav className="chapter-stamps" aria-label="Chapters">
            {chapters.map((c) => (
              <button
                aria-pressed={selectedChapter.id === c.id}
                key={c.id}
                onClick={() => setSelected(c.id)}
                style={{
                  backgroundImage:
                    "linear-gradient(0deg,#160f20ed,#160f2044),url(" +
                    chapterArt(c.track) +
                    ")",
                }}
              >
                <strong>{c.title}</strong>
                <small>
                  {unlocked(c, book)
                    ? Math.round(
                        (100 *
                          c.levels.filter((id) => book.completed.includes(id))
                            .length) /
                          Math.max(1, c.levels.length),
                      ) + "% clear"
                    : "Locked"}{" "}
                  · {c.levels.length} levels
                </small>
              </button>
            ))}
          </nav>
          <section className="path-page">
            <div className="path-caption">
              <h2>{selectedChapter.title}</h2>
              <p>{selectedChapter.description}</p>
              <p>
                {selectedChapter.levels.reduce(
                  (n, id) => n + (index[id]?.secrets ?? 0),
                  0,
                )}{" "}
                secret areas ·{" "}
                {index[selectedChapter.levels.at(-1) ?? ""]?.boss ??
                  "Final encounter"}{" "}
                ·{" "}
                {selectedChapter.availability === "free"
                  ? "Free chapter"
                  : "Expansion"}
              </p>
            </div>
            <ol className="level-path">
              {selectedChapter.levels.map((id, pathIndex) => {
                const node = index[id],
                  mark = marks[id],
                  clear = book.completed.includes(id);
                return (
                  <li key={id}>
                    <article className={clear ? "cleared" : ""}>
                      <div className="level-art">
                        <img
                          src={
                            selectedCover || chapterArt(selectedChapter.track)
                          }
                          style={{
                            objectPosition:
                              18 + ((pathIndex * 37) % 72) + "% center",
                          }}
                          alt=""
                        />
                        {node?.portrait && (
                          <img
                            className="level-character"
                            src={characterPath(node.portrait, "sprite")}
                            alt=""
                          />
                        )}
                      </div>
                      <div>
                        <h3>{node?.title ?? human(id)}</h3>
                        <p>
                          {node?.difficulty
                            ? human(node.difficulty) + " · "
                            : ""}
                          {clear
                            ? "Cleared"
                            : mark
                              ? "In progress"
                              : "Unplayed"}
                          {node?.version && node.version !== "1.0.0" && !clear
                            ? " · Updated"
                            : ""}
                        </p>
                        <small>
                          {mark?.best !== undefined
                            ? "Best " + clockText(mark.best) + " · "
                            : ""}
                          {mark?.deaths ?? 0} retries · {mark?.items ?? 0}/
                          {node?.items ?? 0} collectibles ·{" "}
                          {node?.optional ?? 0} optional
                        </small>
                        {!!node?.rewards.length && (
                          <small>
                            Rewards ·{" "}
                            {node.rewards
                              .map((reward) => titles[reward] ?? human(reward))
                              .join(", ")}
                          </small>
                        )}
                        {unlocked(selectedChapter, book) &&
                        (node?.prerequisites ?? []).every((p) =>
                          book.completed.includes(p),
                        ) ? (
                          <a href={"?level=" + id}>Play level</a>
                        ) : (
                          <span className="lock-note">
                            Clear{" "}
                            {chapters
                              .filter((c) =>
                                selectedChapter.unlock.includes(c.id),
                              )
                              .map((c) => c.title)
                              .join(" and ") || "its prerequisite"}{" "}
                            first
                          </span>
                        )}
                      </div>
                    </article>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}
      {page === "locker" && <ExtrasWardrobe />}
      {page === "locker" && (
        <section className="field-sheet">
          <WardrobeControls
            appearance={settings.appearance}
            change={(appearance) => {
              const next = { ...settings, appearance };
              setSettings(next);
              write("settings", next);
            }}
          />
        </section>
      )}
      {page === "settings" && (
        <section className="field-sheet">
          <p>
            The settings desk uses your current run and saves changes as you
            make them.
          </p>
          <a className="ink-link" href={continueUrl + "&panel=settings"}>
            Open settings desk
          </a>
        </section>
      )}
      {page === "achievements" && <TrophyShelf />}
      {page === "achievements" && (
        <section className="reward-sheet">
          {book.rewards.length ? (
            book.rewards.map((reward, i) => (
              <article key={reward}>
                <img
                  src={characterPath(
                    ["attendance-ghost", "backbencher", "bro-exe"][i % 3],
                    "portrait",
                  )}
                  alt=""
                />
                <strong>{titles[reward] ?? human(reward)}</strong>
              </article>
            ))
          ) : (
            <p>
              Clear levels and uncover optional challenges to fill the trophy
              shelf.
            </p>
          )}
        </section>
      )}
      {page === "credits" && (
        <section className="field-sheet">
          <h2>Campus.exe</h2>
          <p>
            Game design, programming and level scripting · Campus.exe project.
          </p>
          <p>
            Character designs from the supplied campus roster. Environment and
            cover illustrations created for this game.
          </p>
          <p>Built with Phaser, Matter and React.</p><a href="./handbook.html">Student handbook and feedback</a>
        </section>
      )}
    </main>
  );
}
