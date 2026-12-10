import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { DocumentLevel } from "../src/content/types";
import { checked, problems } from "../src/content/validation";
import { achievements, applyEvent, equip, profile } from "../src/live/profile";
import {
  validateRelease,
  verifyBytes,
  type Release,
} from "../src/live/releases";
import {
  approvedDaily,
  bestRuns,
  dailyChallenge,
  dailyVariant,
  finishSplit,
} from "../src/live/runs";
import { applySnapshot, snapshot } from "../src/live/sync";
import { acceptVotes, enableAudience } from "../src/live/audience";
import { write } from "../src/core/storage";

const storage = new Map<string, string>();
vi.stubGlobal("localStorage", {
  get length() {
    return storage.size;
  },
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => storage.set(k, v),
  removeItem: (k: string) => storage.delete(k),
  key: (i: number) => [...storage.keys()][i],
});
beforeEach(() => storage.clear());
const [router] = JSON.parse(
  readFileSync("public/content/releases.json", "utf8"),
) as Release[];

describe("live game progression", () => {
  test("awards coins once and equips cosmetic-only rewards", () => {
    const first = applyEvent(profile(), {
      kind: "clear",
      level: "late-again",
      deaths: 0,
    });
    expect(first.achievements).toContain("first");
    expect(
      applyEvent(first, { kind: "clear", level: "late-again", deaths: 0 }),
    ).toEqual(first);
    write("player-profile", first);
    const equipped = equip("chilli");
    expect(equipped.equipped.glasses).toBe("chilli");
    expect(equipped.coins).toBe(first.coins - 10);
    expect(equip("chilli").coins).toBe(equipped.coins);
    expect(new Set(achievements.map((a) => a.id)).size).toBe(
      achievements.length,
    );
  });
  test("backs up guest progress and excludes session tokens", () => {
    write("settings", { subtitles: true, hud: "streamer" });
    write("save", { levelId: "roll-call", version: 2 });
    write("audience-session", { key: "private" });
    const original = snapshot();
    expect(original.entries).not.toHaveProperty("audience-session");
    applySnapshot({ ...original, entries: { settings: { subtitles: false } } });
    expect(snapshot().entries.settings).toEqual({ subtitles: false });
    expect(JSON.parse(storage.get("campus.save-recovery")!)).toEqual(original);
  });
  test("records ordered splits under separate category versions", () => {
    const route = ["a", "b"];
    finishSplit("v1", "first", { id: "b", seconds: 1, deaths: 0 }, route);
    finishSplit("v1", "first", { id: "a", seconds: 2, deaths: 1 }, route);
    expect(bestRuns()).toEqual({});
    finishSplit("v1", "first", { id: "b", seconds: 3, deaths: 0 }, route);
    finishSplit("v2", "second", { id: "a", seconds: 9, deaths: 0 }, ["a"]);
    expect(bestRuns().v1.splits.map((s) => s.seconds)).toEqual([2, 3]);
    expect(bestRuns().v2.splits[0].seconds).toBe(9);
  });
});
describe("declarative releases and challenges", () => {
  test("activates an optional reward pack using gameplay events", () => {
    write("installed-releases", [router]);
    const unlock = applyEvent(profile(), {
      kind: "secret",
      level: router.levels[0].id,
      id: "vent",
    });
    expect(unlock.achievementNames?.["router-detention-guest-network"]).toBe(
      "Guest Wi-Fi Auditor",
    );
    expect(unlock.coins).toBe(15);
  });
  test("validates the router expansion and rejects tampered assets and missing dependencies", async () => {
    const catalog = validateRelease(router, []);
    const data = readFileSync("public/" + router.files[0].path);
    await verifyBytes(Uint8Array.from(data).buffer, router.files[0].sha256);
    await expect(
      verifyBytes(new ArrayBuffer(5), router.files[0].sha256),
    ).rejects.toThrow("integrity");
    expect(checked(JSON.parse(data.toString()), catalog).title).toBe(
      "Principal Inside the Wi-Fi Router",
    );
    expect(() =>
      validateRelease({ ...router, depends: ["ghost-pack"] }, []),
    ).toThrow("dependency");
    expect(() => validateRelease({ ...router, engine: "9" }, [])).toThrow(
      "incompatible",
    );
    expect(() =>
      validateRelease(
        { ...router, files: [{ ...router.files[0], path: "malicious.js" }] },
        [],
      ),
    ).toThrow("release files");
  });
  test("validates a year of deterministic variants against the authored routes", () => {
    const docs = new Map(
      approvedDaily.map((id) => [
        id,
        JSON.parse(
          readFileSync("public/content/levels/" + id + ".json", "utf8"),
        ) as DocumentLevel,
      ]),
    );
    for (let day = 0; day < 366; day++) {
      const date = new Date(Date.UTC(2028, 0, day + 1))
        .toISOString()
        .slice(0, 10);
      const challenge = dailyChallenge(date);
      expect(dailyChallenge(date)).toEqual(challenge);
      const original = docs.get(challenge.level)!;
      const variant = dailyVariant(original, challenge.seed);
      expect(variant.completion).toEqual(original.completion);
      expect(problems(variant)).toEqual([]);
    }
  });
  test("requires an active authorized audience session and applies cooldown", () => {
    vi.useFakeTimers();
    const winner = vi.fn();
    let vote: (message: unknown) => void = () => {};
    const stop = acceptVotes(winner, {
      listen: (receive) => {
        vote = receive;
        return () => {};
      },
      send: () => {},
    });
    try {
      const session = enableAudience(true)!;
      vote({ key: "wrong", action: "mom-calling", id: "one" });
      vote({ key: session.key, action: "unknown", id: "two" });
      vote({ key: session.key, action: "mom-calling", id: "three" });
      vi.advanceTimersByTime(6500);
      expect(winner).toHaveBeenCalledExactlyOnceWith("mom-calling");
      vote({ key: session.key, action: "ghost-hud", id: "four" });
      vi.advanceTimersByTime(6500);
      expect(winner).toHaveBeenCalledTimes(1);
    } finally {
      stop();
      vi.useRealTimers();
    }
  });
});
