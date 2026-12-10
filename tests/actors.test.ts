import { describe, expect, it } from "vitest";
import {
  Brain,
  perceive,
  insideZone,
  type Frame,
  type Tuning,
} from "../src/actors/brain";
import { canStrike, hitPoints, playerNoise } from "../src/actors/combat";
import { roster } from "../src/actors/roster";
import {
  normalizeAppearance,
  standardAppearance,
} from "../src/actors/appearance";

const config: Tuning = {
  temper: "hostile",
  patrol: 30,
  reach: 55,
  windup: 300,
  recovery: 450,
  perception: { sight: 250, cone: Math.PI, hearing: 200, vertical: 80 },
};
const frame = (at: number, overrides: Partial<Frame> = {}): Frame => ({
  at,
  dt: 100,
  self: { x: 100, y: 300 },
  target: { x: 135, y: 300, noise: 0, concealed: false },
  face: 1,
  blocked: () => false,
  safe: false,
  ...overrides,
});

describe("perception", () => {
  it("respects field of view, walls, noise, and concealment", () => {
    expect(perceive(config.perception, frame(0)).seen).toBe(true);
    expect(perceive(config.perception, frame(0, { face: -1 })).seen).toBe(
      false,
    );
    const noisy = frame(0, {
      target: { x: 135, y: 300, noise: 1, concealed: false },
      blocked: () => true,
    });
    expect(perceive(config.perception, noisy)).toMatchObject({
      seen: false,
      heard: true,
    });
    expect(
      perceive(config.perception, {
        ...noisy,
        target: { ...noisy.target, concealed: true },
      }),
    ).toMatchObject({ seen: false, heard: false });
    expect(perceive({ ...config.perception, phase: true }, noisy).seen).toBe(
      true,
    );
  });
  it("separates safe zones from normal pursuit", () => {
    const brain = new Brain({ x: 100, y: 300 }, config);
    expect(brain.step(frame(0, { safe: true })).state).toBe("retreat");
    expect(
      insideZone({ x: 22, y: 28 }, { x: 20, y: 20, width: 12, height: 20 }),
    ).toBe(true);
  });
});

describe("actor behavior", () => {
  it("telegraphs attacks, cancels attacks against hidden players and preserves cooldown", () => {
    const brain = new Brain({ x: 100, y: 300 }, config);
    expect(brain.step(frame(0)).state).toBe("suspicious");
    expect(brain.step(frame(100)).state).toBe("alert");
    expect(brain.step(frame(300)).state).toBe("attack");
    expect(brain.step(frame(450)).strike).toBeUndefined();
    expect(
      brain.step(
        frame(600, { target: { x: 135, y: 300, noise: 0, concealed: true } }),
      ),
    ).toMatchObject({ state: "recover", strike: false });
    expect(brain.step(frame(1049)).state).toBe("recover");
    expect(brain.step(frame(1100)).state).toBe("attack");
  });
  it("supports stun, scripted action, last-known search and a friendly transition", () => {
    const brain = new Brain({ x: 100, y: 300 }, config);
    brain.step(frame(100));
    expect(brain.step(frame(200, { face: -1 })).destination).toEqual({
      x: 135,
      y: 300,
    });
    brain.stun(300, 270);
    expect(brain.step(frame(560)).state).toBe("stunned");
    expect(brain.step(frame(570)).state).toBe("recover");
    brain.cinematic(700, 300);
    expect(brain.step(frame(710)).state).toBe("cinematic");
    brain.allegiance("friendly", 1200);
    expect(brain.step(frame(1300)).state).toBe("friendly");
  });
  it("warns before following up after a warp and respects its safe buffer", () => {
    const brain = new Brain(
      { x: 100, y: 300 },
      { ...config, teleport: { range: 145, cooldown: 3500 } },
    );
    const target = { x: 280, y: 300, noise: 0, concealed: false };
    brain.step(frame(0, { target }));
    brain.step(frame(100, { target }));
    const result = brain.step(frame(300, { target }));
    expect(result.state).toBe("cinematic");
    expect(Math.abs(result.teleport!.x - target.x)).toBeGreaterThan(80);
    expect(brain.step(frame(440, { target })).strike).toBeUndefined();
  });
});

it("keeps combat and noise checks bounded", () => {
  expect(canStrike({ x: 20, y: 20 }, { x: 24, y: 20 }, 10, false)).toBe(false);
  expect(hitPoints(1, 4)).toBe(0);
  expect(playerNoise(7, false, false, false)).toBeGreaterThan(
    playerNoise(4, false, true, false),
  );
  expect(playerNoise(4, true, false, true)).toBe(1);
});

it("declares fifteen reusable profiles and normalizes older wardrobe settings", () => {
  expect(Object.keys(roster)).toHaveLength(15);
  expect(normalizeAppearance(undefined)).toEqual(standardAppearance);
  expect(
    normalizeAppearance({ hair: "side-part", skin: "deep" }),
  ).toMatchObject({ hair: "side-part", skin: "deep", outfit: "uniform" });
});
