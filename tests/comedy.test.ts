import { expect, it } from "vitest";
import {
  ComedyScheduler,
  matches,
  resolveLine,
  type ComedyContext,
  type ComedyEvent,
} from "../src/content/comedy/model";
import {
  comedyEvents,
  comedyProblems,
  packProblems,
} from "../src/content/comedy/packs";

const context: ComedyContext = {
  level: "level",
  chapter: "school",
  objective: "exit",
  difficulty: "medium",
  progress: 45,
  health: 2,
  attendance: 62,
  failures: 1,
  idle: 5000,
  enemyDistance: 500,
  humor: "clean",
  jumpscares: "full",
  reduced: false,
  busy: false,
};
const event: ComedyEvent = {
  id: "test",
  line: "test",
  title: "Test",
  effect: "notice",
  category: "popup",
  weight: 1,
  priority: 1,
  cooldown: 60000,
  duration: 4000,
  group: "same",
};
it("loads at least 50 distinct, validated events and rejects invalid packs", () => {
  expect(comedyEvents.length).toBeGreaterThanOrEqual(50);
  expect(comedyProblems()).toEqual([]);
  expect(
    packProblems({
      id: "test",
      version: 1,
      events: [event],
      dialogue: { other: { clean: "Different" } },
    }),
  ).toContain("Missing dialogue for test");
  expect(
    packProblems({
      id: "test",
      version: 1,
      events: [{ ...event, when: { minProgress: 70, maxProgress: 10 } }],
      dialogue: { test: { clean: "Test" } },
    }),
  ).toContain("Invalid progress range: test");
});
it("replays a seed and avoids repeating recent events", () => {
  const events = comedyEvents.map((e) => e.event);
  const timeline = (seed: number) => {
    const scheduler = new ComedyScheduler(events, seed),
      results: string[] = [];
    for (let t = 0; t < 240000; t += 1000) {
      const picked = scheduler.pick(t, context);
      if (picked) results.push(picked.id);
    }
    return results;
  };
  const first = timeline(1123);
  expect(first.length).toBeGreaterThan(3);
  expect(timeline(1123)).toEqual(first);
  expect(timeline(993)).not.toEqual(first);
  for (let i = 0; i < first.length; i++)
    expect(first.slice(Math.max(0, i - 5), i)).not.toContain(first[i]);
});
it("honors priority, speedrun mode, session limits, and protection windows", () => {
  const rare = { ...event, id: "rare", priority: 3, once: "session" } as const;
  const seen = new Set<string>();
  const scheduler = new ComedyScheduler([event, rare], 1, seen);
  expect(scheduler.pick(20000, context, false)).toBeUndefined();
  expect(scheduler.pick(20000, { ...context, busy: true })).toBeUndefined();
  scheduler.protect(20000, 13000);
  expect(scheduler.pick(31000, context)).toBeUndefined();
  expect(scheduler.pick(34000, context)?.id).toBe("rare");
  expect(scheduler.pick(47000, context)).toBeUndefined();
  expect(
    new ComedyScheduler([event, rare], 1, seen).pick(34000, context)?.id,
  ).toBe("test");
});
it("filters context and falls back to clean dialogue for Streamer Mode", () => {
  const line = { clean: "A clean line", hostel: "An adult line" };
  expect(resolveLine(line, "hostel")).toBe("An adult line");
  expect(resolveLine(line, "streamer")).toBe("A clean line");
  expect(matches(context, { maxAttendance: 60 })).toBe(false);
  expect(matches(context, { minEnemyDistance: 450, minFailures: 1 })).toBe(
    true,
  );
  expect(
    matches({ ...context, jumpscares: "off" }, { fullEffects: true }),
  ).toBe(false);
});
