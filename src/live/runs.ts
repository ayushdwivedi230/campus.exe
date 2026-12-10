import type { DocumentLevel } from "../content/types";
import { read, write } from "../core/storage";

export const approvedDaily = [
  "late-again",
  "roof-relay",
  "refund-counter",
] as const;
export function seedOf(value: string) {
  let hash = 2166136261;
  for (const letter of value)
    hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return hash >>> 0;
}
export function dailyChallenge(value: string) {
  const seed = seedOf("daily-v1/" + value);
  return {
    seed,
    level: approvedDaily[seed % approvedDaily.length],
    time: 90 + (seed % 4) * 15,
  };
}
export function dailyVariant(doc: DocumentLevel, seed: number): DocumentLevel {
  const start = doc.entities.find((e) => e.kind === "spawn")!;
  return {
    ...doc,
    seed,
    entities: [
      ...doc.entities,
      {
        id: "daily-bonus",
        kind: "secret",
        x: start.x + 24 + (seed % 32),
        y: start.y,
        width: 52,
        height: 100,
      },
    ],
    objectives: [
      ...doc.objectives,
      {
        id: "daily-detour",
        title: "Find the Daily Chaos stamp near the entrance",
        type: "discover",
        target: "daily-bonus",
        optional: true,
      },
    ],
  };
}
export type Split = { id: string; seconds: number; deaths: number };
export type TimedRun = { splits: Split[]; stamp: number };
export function timedRun(key: string) {
  return read<TimedRun>("timer." + key, { splits: [], stamp: 0 });
}
export function bestRuns() {
  return read<Record<string, TimedRun>>("personal-bests", {});
}
export const runTotal = (run: TimedRun) =>
  run.splits.reduce(
    (totals, split) => ({
      seconds: totals.seconds + split.seconds,
      deaths: totals.deaths + split.deaths,
    }),
    { seconds: 0, deaths: 0 },
  );
export function finishSplit(
  key: string,
  attempt: string,
  split: Split,
  route: string[],
  eligible = true,
) {
  const current = timedRun(attempt);
  if (route[current.splits.length] !== split.id) return;
  const run = { stamp: Date.now(), splits: [...current.splits, split] };
  write("timer." + attempt, run);
  if (run.splits.length !== route.length || !eligible) return;
  const best = bestRuns();
  if (!best[key] || runTotal(run).seconds < runTotal(best[key]).seconds)
    write("personal-bests", { ...best, [key]: run });
}
