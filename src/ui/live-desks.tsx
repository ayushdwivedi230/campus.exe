import { useEffect, useState, type FormEvent } from "react";
import { read, write } from "../core/storage";
import { loadSettings } from "../core/settings";
import {
  catalog,
  installRelease,
  releases,
  removeRelease,
  rollbackReleases,
  type Release,
} from "../live/releases";
import {
  api,
  applySnapshot,
  snapshot,
  type CloudSave,
  type SaveData,
} from "../live/sync";
import {
  achievementRegistry,
  cosmetics,
  equip,
  profile,
} from "../live/profile";
import {
  clipHistory,
  audienceOptions,
  audienceSession,
  enableAudience,
  submitVote,
  sessionStats,
  type AudienceAction,
} from "../live/audience";
import { bestRuns, dailyChallenge, runTotal } from "../live/runs";
import { clockText } from "./field-records";

export function TrophyShelf() {
  const player = profile();
  const earned = player.achievements;
  const achievements = achievementRegistry();
  const retired = Object.entries(player.achievementNames ?? {}).filter(
    ([id]) => !achievements.some((a) => a.id === id),
  );
  return (
    <section className="field-sheet live-sheet">
      <h2>Achievement register</h2>
      <p>
        {earned.length} / {achievements.length + retired.length} stamps earned
      </p>
      <ul>
        {retired.map(([id, name]) => (
          <li key={id}>
            <strong>★ {name}</strong> · Earned
          </li>
        ))}
        {achievements.map((a) => (
          <li key={a.id}>
            <strong>
              {earned.includes(a.id) ? "★ " : ""}
              {a.name}
            </strong>{" "}
            · {earned.includes(a.id) ? "Earned" : a.hint}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ExtrasWardrobe() {
  const [p, update] = useState(profile);
  return (
    <section className="field-sheet live-sheet">
      <h2>Contraband shelf</h2>
      <p>{p.coins} campus coins</p>
      <div className="live-actions">
        {cosmetics.map((item) => (
          <button
            key={item.id}
            aria-pressed={p.equipped[item.slot] === item.id}
            disabled={!p.owned.includes(item.id) && p.coins < item.cost}
            onClick={() => update(equip(item.id))}
          >
            {item.icon} {item.name} ·{" "}
            {p.equipped[item.slot] === item.id
              ? "Equipped"
              : p.owned.includes(item.id)
                ? "Equip"
                : item.cost + " coins"}
          </button>
        ))}
      </div>
    </section>
  );
}
export function RunDesk({ daily = false }: { daily?: boolean }) {
  const day = new Date().toISOString().slice(0, 10);
  const challenge = dailyChallenge(day);
  const [scope, setScope] = useState("chapter");
  const [route, setRoute] = useState(catalog.chapters[0].id);
  const [level, setLevel] = useState(catalog.chapters[0].levels[0]);
  const [events, setEvents] = useState(false);
  const [seed, setSeed] = useState("");
  const [rankings, setRankings] = useState<
    { nickname: string; seconds: number; deaths: number }[] | null
  >(null);
  const [rankStatus, setRankStatus] = useState("");
  async function leaderboard(key: string) {
    setRankStatus("Loading verified rankings");
    setRankings(null);
    try {
      const rows = await api<NonNullable<typeof rankings>>(
        "leaderboard?category=" + encodeURIComponent(key),
      );
      setRankings(rows);
      setRankStatus(
        rows.length
          ? "Verified rankings"
          : "No verified runs in this category yet",
      );
    } catch {
      setRankStatus("Verified rankings are unavailable on this server");
    }
  }
  const chapter = catalog.chapters.find((c) => c.id === route)!;
  const params = daily
    ? new URLSearchParams({ daily: "1", day })
    : new URLSearchParams({
        speedrun: "1",
        scope,
        events: events ? "on" : "off",
        seed,
        ...(scope === "campaign"
          ? {}
          : scope === "level"
            ? { level }
            : { track: chapter.track, chapter: route }),
      });
  return (
    <section className="field-sheet live-sheet">
      {daily ? (
        <>
          <h2>{day} · UTC</h2>
          <p>
            {challenge.level.replaceAll("-", " ")} · {challenge.time}s target ·
            seed {challenge.seed}
          </p>
          <p>
            Find the optional Daily Chaos stamp. The route stays playable if the
            target time runs out.
          </p>
        </>
      ) : (
        <>
          <label>
            Run category{" "}
            <select value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="level">Single level</option>
              <option value="chapter">Chapter</option>
              <option value="campaign">Full story campaign</option>
            </select>
          </label>
          {scope !== "campaign" && (
            <label>
              Route{" "}
              <select
                value={route}
                onChange={(e) => {
                  setRoute(e.target.value);
                  setLevel(
                    catalog.chapters.find((c) => c.id === e.target.value)!
                      .levels[0],
                  );
                }}
              >
                {catalog.chapters
                  .filter((c) => c.enabled && c.levels.length)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {scope === "level" && (
            <label>
              Level{" "}
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                {chapter.levels.map((id) => (
                  <option key={id} value={id}>
                    {id.replaceAll("-", " ")}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Comedy events{" "}
            <input
              type="checkbox"
              checked={events}
              onChange={(e) => setEvents(e.target.checked)}
            />
          </label>
          <label>
            Custom seed{" "}
            <input
              value={seed}
              maxLength={40}
              onChange={(e) => setSeed(e.target.value)}
            />
          </label>
        </>
      )}
      <a className="ink-link" href={"?" + params}>
        Open run
      </a>
      <h2>Personal bests</h2>
      <ul>
        {Object.entries(bestRuns())
          .filter(([key]) => key.startsWith(daily ? "daily-v1/" : "speed-v1/"))
          .map(([key, run]) => {
            const total = runTotal(run);
            return (
              <li key={key} title={key}>
                {key.split("/")[1]} · {run.splits[0]?.id.replaceAll("-", " ")} ·{" "}
                {clockText(total.seconds)} · {total.deaths} deaths{" "}
                {!daily && (
                  <button onClick={() => void leaderboard(key)}>
                    Verified rankings
                  </button>
                )}
              </li>
            );
          })}
      </ul>
      {rankStatus && <p role="status">{rankStatus}</p>}
      {rankings?.length ? (
        <ol>
          {rankings.map((row, i) => (
            <li key={i}>
              {row.nickname} · {clockText(row.seconds)} · {row.deaths} deaths
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
export function ReleaseDesk() {
  const [available, setAvailable] = useState<Release[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const installed = releases();
  useEffect(() => {
    fetch("./content/releases.json", { cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw Error("Release listing unavailable");
        return r.json() as Promise<Release[]>;
      })
      .then(setAvailable)
      .catch((e) => setStatus(String(e)));
  }, []);
  async function change(action: () => void | Promise<void>) {
    setBusy(true);
    try {
      await action();
      location.reload();
    } catch (e) {
      setStatus(String(e));
      setBusy(false);
    }
  }
  return (
    <section className="field-sheet live-sheet">
      <h2>Extra Detention</h2>
      <p role="status">{status}</p>
      {[
        ...new Map([...installed, ...available].map((r) => [r.id, r])).values(),
      ].map((r) => {
        const current = installed.find((pack) => pack.id === r.id);
        return (
          <article key={r.id}>
            <h3>
              {r.chapters[0]?.title ?? r.id} · {r.version}
            </h3>
            <p>{r.description}</p>
            <p>{r.changelog}</p>
            <p>
              {current?.version === r.version ? "Installed" : "New release"}
              {r.depends.length ? " · Requires " + r.depends.join(", ") : ""}
            </p>
            {current?.version !== r.version && (
              <button
                disabled={busy}
                onClick={() =>
                  void change(() =>
                    installRelease(r, (n, total) =>
                      setStatus("Verified " + n + " / " + total + " files"),
                    ),
                  )
                }
              >
                Download pack
              </button>
            )}
            {current && (
              <>
                {" "}
                <a
                  className="ink-link"
                  href={"?library=1&chapter=" + current.chapters[0].id}
                >
                  View chapter
                </a>{" "}
                <button
                  disabled={busy}
                  onClick={() => void change(() => removeRelease(r.id))}
                >
                  Remove pack
                </button>
              </>
            )}
          </article>
        );
      })}
      <button
        disabled={busy || !read("release-rollback", null)}
        onClick={() => void change(rollbackReleases)}
      >
        Restore previous content selection
      </button>
    </section>
  );
}
export function StreamDesk() {
  const [s, settings] = useState(loadSettings);
  const [session, setSession] = useState(audienceSession);
  const [nickname, setNickname] = useState(() => read("share-nickname", ""));
  const query = new URLSearchParams(location.search);
  const [key, setKey] = useState(query.get("vote") ?? "");
  const [note, setNote] = useState("");
  const markers = clipHistory();
  const set = (next: typeof s) => {
    settings(next);
    write("settings", next);
  };
  return (
    <section className="field-sheet live-sheet">
      <label>
        <input
          type="checkbox"
          checked={s.hud === "streamer"}
          onChange={(e) =>
            set({
              ...s,
              hud: e.target.checked ? "streamer" : "full",
              ...(e.target.checked
                ? { clean: true, humor: "streamer" as const }
                : {}),
            })
          }
        />{" "}
        Streamer HUD and clean dialogue
      </label>
      <label>
        <input
          type="checkbox"
          checked={s.subtitles}
          onChange={(e) => set({ ...s, subtitles: e.target.checked })}
        />{" "}
        Subtitles
      </label>
      <label>
        <input
          type="checkbox"
          checked={!s.volumes.music}
          onChange={(e) =>
            set({
              ...s,
              volumes: { ...s.volumes, music: e.target.checked ? 0 : 0.5 },
            })
          }
        />{" "}
        Mute music for streams
      </label>
      <label>
        Result-card nickname{" "}
        <input
          maxLength={28}
          value={nickname}
          onChange={(e) => {
            setNickname(e.target.value);
            write("share-nickname", e.target.value);
          }}
        />
      </label>
      <h2>Local audience vote</h2>
      <p>
        Open the audience link in another tab of this browser while a story
        level is active. Voting closes after six seconds and resets after 45
        seconds.
      </p>
      <button
        onClick={() => {
          setSession(enableAudience(!session));
        }}
      >
        {session
          ? "Disable audience voting"
          : "Enable audience voting for two hours"}
      </button>
      {session && (
        <a
          className="ink-link"
          href={"?front=stream&vote=" + session.key}
          target="_blank"
          rel="noreferrer"
        >
          Open audience tab
        </a>
      )}
      <label>
        Session key{" "}
        <input
          maxLength={36}
          value={key}
          onChange={(e) => setKey(e.target.value)}
        />
      </label>
      <div className="live-actions">
        {(Object.keys(audienceOptions) as AudienceAction[]).map((action) => (
          <button
            key={action}
            disabled={key.length !== 36}
            onClick={() => {
              submitVote(key, action);
              setNote("Vote sent");
            }}
          >
            {audienceOptions[action]}
          </button>
        ))}
      </div>
      <p role="status">{note}</p>
      <h2>This tab’s session</h2>
      <p>
        {sessionStats().clears} clears · {sessionStats().deaths} deaths ·{" "}
        {clockText(sessionStats().seconds)} across completed levels
      </p>
      <h2>Clip markers</h2>
      <ul>
        {markers.map((m, i) => (
          <li key={i}>
            {clockText(m.seconds)} · {m.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
export function AccountDesk() {
  const [user, name] = useState<string | null>(null);
  const [notice, setNotice] = useState(
    "Guest progress is stored on this device.",
  );
  const [cloud, setCloud] = useState<
    (CloudSave & { conflict?: boolean; hasBackup?: boolean }) | null
  >(null);
  const [busy, setBusy] = useState(false);
  const localBackup = read<SaveData | null>("save-recovery", null);
  const update = async () => setCloud(await api("save"));
  useEffect(() => {
    void api<{ name: string | null }>("account")
      .then(async (account) => {
        name(account.name);
        if (account.name) await update();
      })
      .catch(() => {});
  }, []);
  async function act(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setNotice(String(e));
    } finally {
      setBusy(false);
    }
  }
  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const action =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ??
      "login";
    void act(async () => {
      const result = await api<{ name: string }>("account/" + action, "POST", {
        name: form.get("name"),
        password: form.get("password"),
      });
      name(result.name);
      await update();
      setNotice("Choose which version of your save to keep.");
    });
  }
  return (
    <section className="field-sheet live-sheet">
      <p role="status">{notice}</p>
      {!user ? (
        <form onSubmit={signIn}>
          <label>
            Account nickname{" "}
            <input
              name="name"
              pattern="[a-z0-9_\-]{3,32}"
              required
              autoComplete="username"
            />
          </label>
          <label>
            Password{" "}
            <input
              name="password"
              type="password"
              minLength={12}
              maxLength={128}
              required
              autoComplete="current-password"
            />
          </label>
          <button disabled={busy} value="login">
            Sign in
          </button>{" "}
          <button disabled={busy} value="register">
            Create account
          </button>
        </form>
      ) : (
        <>
          <p>
            Cloud revision {cloud?.revision ?? "loading"}. Loading cloud
            progress saves a local recovery copy.
          </p>
          <div className="live-actions">
            <button
              disabled={busy || !cloud}
              onClick={() =>
                void act(async () => {
                  const value = await api<CloudSave & { conflict?: boolean }>(
                    "save",
                    "PUT",
                    { revision: cloud?.revision, save: snapshot() },
                  );
                  setCloud(value);
                  setNotice(
                    value.conflict
                      ? "Another device updated the save. Choose Use cloud save or replace that revision with this device."
                      : "Device save copied to cloud.",
                  );
                })
              }
            >
              {cloud?.conflict
                ? "Replace latest cloud revision"
                : "Upload device save"}
            </button>
            <button
              disabled={busy || !cloud?.save}
              onClick={() => {
                if (cloud?.save) {
                  applySnapshot(cloud.save);
                  location.reload();
                }
              }}
            >
              Use cloud save
            </button>
            <button
              disabled={busy || !cloud?.hasBackup}
              onClick={() =>
                void act(async () => {
                  const { save } = await api<CloudSave>("save/backup");
                  if (save) {
                    applySnapshot(save);
                    location.reload();
                  }
                })
              }
            >
              Recover previous cloud save
            </button>
            <button
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await api("account/logout", "POST");
                  name(null);
                  setCloud(null);
                  setNotice("Signed out.");
                })
              }
            >
              Sign out
            </button>
            <button
              disabled={busy}
              onClick={() => {
                if (
                  !confirm(
                    "Permanently delete this account and its cloud saves?",
                  )
                )
                  return;
                void act(async () => {
                  await api("account/delete", "POST");
                  name(null);
                  setCloud(null);
                  setNotice("Account and cloud saves deleted.");
                });
              }}
            >
              Delete account
            </button>
          </div>
        </>
      )}
      {localBackup && (
        <button
          onClick={() => {
            applySnapshot(localBackup);
            location.reload();
          }}
        >
          Recover previous device save
        </button>
      )}
      <button
        onClick={() => {
          if (
            !confirm(
              "Permanently delete this device’s progress, settings and recovery copy?",
            )
          )
            return;
          for (const key of Object.keys(localStorage))
            if (key.startsWith("campus.")) localStorage.removeItem(key);
          for (const key of Object.keys(sessionStorage))
            if (key.startsWith("campus.")) sessionStorage.removeItem(key);
          void caches
            .keys()
            .then((names) =>
              Promise.all(
                names
                  .filter((name) => name.startsWith("campus-release-"))
                  .map((name) => caches.delete(name)),
              ),
            )
            .finally(() => location.reload());
        }}
      >
        Delete device data
      </button>
    </section>
  );
}

export function PublishingDesk() {
  const [token, setToken] = useState("");
  const [authorized, auth] = useState(false);
  const [drafts, setDrafts] = useState<{ manifest: Release; state: string }[]>(
    [],
  );
  const [active, setActive] = useState<
    { id: string; version: string; prior?: string }[]
  >([]);
  const [json, setJson] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function admin<T>(path: string, data?: unknown): Promise<T> {
    const response = await fetch("./api/publishing/" + path, {
      method: data ? "POST" : "GET",
      cache: "no-store",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (!response.headers.get("content-type")?.includes("application/json"))
      throw Error("Publishing service unavailable");
    const value = await response.json();
    if (!response.ok) throw Error(value.error);
    return value;
  }
  async function refresh() {
    const result = await admin<{
      drafts: typeof drafts;
      active: typeof active;
    }>("releases");
    setDrafts(result.drafts);
    setActive(result.active);
    auth(true);
  }
  async function act(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setStatus(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="field-sheet live-sheet">
      <label>
        Publisher token{" "}
        <input
          type="password"
          value={token}
          onChange={(e) => {
            setToken(e.target.value);
            auth(false);
          }}
        />
      </label>
      <button disabled={busy || !token} onClick={() => void act(refresh)}>
        Open release register
      </button>
      {authorized && (
        <>
          <label>
            Release manifest JSON{" "}
            <textarea
              rows={14}
              value={json}
              onChange={(e) => setJson(e.target.value)}
            />
          </label>
          <label>
            Level JSON and approved assets{" "}
            <input
              type="file"
              multiple
              accept=".json,.png,.webp,.ogg"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
          </label>
          <button
            disabled={busy}
            onClick={() =>
              void act(async () => {
                const manifest = JSON.parse(json) as Release;
                const pairs = await Promise.all(
                  manifest.files.map(async ({ path }) => {
                    const file = files.find(
                      (f) => f.name === path.split("/").at(-1),
                    );
                    if (!file || file.size > 1_500_000)
                      throw Error("Missing or oversized asset " + path);
                    const base64 = await new Promise<string>(
                      (resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () =>
                          resolve(String(reader.result).split(",")[1]);
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                      },
                    );
                    return [path, base64];
                  }),
                );
                const verified = await admin<Release>("draft", {
                  manifest,
                  files: Object.fromEntries(pairs),
                });
                setJson(JSON.stringify(verified, null, 2));
                await refresh();
                setStatus("Validated draft ready for preview and publication.");
              })
            }
          >
            Validate and save draft
          </button>
          {drafts.map(({ manifest: r, state }) => (
            <article key={r.id + r.version}>
              <h3>
                {r.id} · {r.version}
              </h3>
              <p>
                {state} · {r.enabled ? "Enabled" : "Disabled"} ·{" "}
                {r.publishAt ?? "Immediate"} · Depends on{" "}
                {r.depends.join(", ") || "base game"}
              </p>
              <p>{r.description}</p>
              <p>{r.changelog}</p>
              <button onClick={() => setJson(JSON.stringify(r, null, 2))}>
                Preview manifest
              </button>{" "}
              {r.levels.map((level) => (
                <button
                  key={level.id}
                  disabled={busy}
                  onClick={() =>
                    void act(async () => {
                      const draft = await admin("preview", {
                        id: r.id,
                        version: r.version,
                        level: level.id,
                      });
                      sessionStorage.setItem(
                        "campus.release-preview",
                        JSON.stringify(draft),
                      );
                      location.assign("?releasePreview=1");
                    })
                  }
                >
                  Playtest {level.id.replaceAll("-", " ")}
                </button>
              ))}{" "}
              <button
                disabled={
                  busy ||
                  active.some((p) => p.id === r.id && p.version === r.version)
                }
                onClick={() =>
                  void act(async () => {
                    await admin("promote", { id: r.id, version: r.version });
                    await refresh();
                    setStatus("Publication pointer updated.");
                  })
                }
              >
                Publish or schedule
              </button>
            </article>
          ))}
          {active.map((p) => (
            <p key={p.id}>
              Active · {p.id} {p.version}{" "}
              <button
                disabled={busy}
                onClick={() =>
                  void act(async () => {
                    await admin("rollback", { id: p.id });
                    await refresh();
                  })
                }
              >
                Rollback
              </button>
            </p>
          ))}
        </>
      )}
      <p role="status">{status}</p>
    </section>
  );
}
