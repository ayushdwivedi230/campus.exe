import { BossEncounter } from "../src/content/boss";
import type { WorldScript } from "../src/content/world-script";
import { attendanceTier } from "../src/content/types";
import attendanceLevel from "../public/content/levels/the-75-percent-curse.json";
import { expect, it } from "vitest";
import { templates, template } from "../src/content/templates";
import { Script } from "../src/content/logic";
import { manifestErrors, problems } from "../src/content/validation";
import registry from "../src/content/registry.json";
import { adapt } from "../src/content/adapter";
it("validates all templates and registers an independent fourth elective", () => {
  for (const mode of templates)
    expect(problems(template(mode)), mode).toEqual([]);
  const r = structuredClone(registry),
    d = template("chase");
  d.id = "fourth-elective";
  r.chapters.find((c) => c.id === d.chapter)!.levels.push(d.id);
  r.levels.push({ id: d.id, version: d.version, chapter: d.chapter });
  expect(manifestErrors(r)).toEqual([]);
  expect(problems(d, r)).toEqual([]);
  expect(adapt(d).document?.id).toBe(d.id);
});
it("rejects dangling triggers, collisions, cycles and non-whitelisted code", () => {
  const d = template("combat");
  d.events[0].target = "absent";
  d.objectives[0].after = ["main"];
  d.entities.push({ ...d.entities[2], kind: "falling", id: "trap" });
  expect(problems(d).join(" ")).toMatch(/overlaps hazard/);
  expect(problems(d).join(" ")).toMatch(/cycle/);
  expect(problems(d).join(" ")).toMatch(/absent/);
  d.events[0].actions = [{ type: "eval", text: "0" }];
  expect(problems(d)).not.toEqual([]);
});
it("keeps objective and one-shot event progress across revisions and branches", () => {
  const d = template("platforming");
  d.events = [
    {
      id: "toast",
      when: "objective",
      target: "main",
      actions: [{ type: "dialogue", text: "Pass!" }],
    },
  ];
  const seen: string[] = [];
  const first = new Script(d, (a) => seen.push(a.type));
  first.match("collect");
  const saved = first.snapshot();
  d.objectives.push(
    {
      id: "bonus",
      type: "discover",
      title: "Secret",
      hidden: true,
      after: ["main"],
    },
    {
      id: "branch",
      type: "dialogue",
      anyOf: ["bonus", "main"],
      title: "Choose",
    },
  );
  const next = new Script(d, (a) => seen.push(a.type), saved);
  next.match("dialogue");
  next.match("collect");
  expect(next.done("branch")).toBe(true);
  expect(seen).toEqual(["dialogue"]);
  expect(next.done("bonus")).toBe(false);
});

it("switches attendance tiers at the configured inclusive thresholds", () => {
  const boundaries: [number, number, number] = [75, 60, 40];
  expect(
    [100, 75, 74.99, 60, 59.99, 40, 39.99, 0].map((value) =>
      attendanceTier(value, boundaries),
    ),
  ).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  expect(attendanceTier(65, [80, 70, 60])).toBe(2);
  expect(problems(attendanceLevel)).toEqual([]);
  const bad = structuredClone(attendanceLevel);
  bad.attendance.thresholds = [60, 75, 40];
  bad.attendance.safe = ["typo"];
  expect(problems(bad).join(" ")).toMatch(
    /thresholds must descend.*invalid attendance safe area/,
  );
});

it("telegraphs a boss pulse, opens its weakness, and restores the next phase from the objective ledger", () => {
  const actions: string[] = [],
    completed = new Set<string>(["first"]);
  const world = {
    doc: {
      width: 1000,
      entities: [],
      objectives: [{ id: "second", target: "breaker" }],
    },
    scene: {
      aliveTime: 0,
      player: { sprite: { x: 300 } },
      bus: { emit: () => {} },
    },
    action: (action: { type: string }) => actions.push(action.type),
    logic: { done: (id: string) => completed.has(id) },
  } as unknown as WorldScript;
  const boss = new BossEncounter(world, [
    {
      goal: "first",
      label: "First",
      interval: 6000,
      warning: 800,
      pattern: [{ type: "slow" }],
    },
    {
      goal: "second",
      label: "Second",
      interval: 6000,
      warning: 800,
      weakness: 1800,
      pattern: [{ type: "shock" }],
    },
  ]);
  boss.tick(0);
  boss.tick(1801);
  world.scene.aliveTime = 1801;
  expect(boss.canUse("breaker")).toBe(false);
  expect(actions).toEqual([]);
  boss.tick(2601);
  world.scene.aliveTime = 2601;
  expect(actions).toEqual(["shock"]);
  expect(boss.canUse("breaker")).toBe(true);
  completed.add("second");
  boss.tick(9000);
  expect(actions).toHaveLength(1);
});
