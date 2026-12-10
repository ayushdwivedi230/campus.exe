import { describe, it, expect, vi } from "vitest";
import { canJump, approach } from "../src/core/services";
import {adapt} from "../src/content/adapter";
import {checked} from "../src/content/validation";
const levels=Object.values(import.meta.glob("../public/content/levels/*.json",{eager:true,import:"default"})).map(d=>adapt(checked(d)));
describe("movement", () => {
  it("accepts a buffered jump during coyote time", () => {
    expect(canJump(105, 0, 0)).toBe(true);
    expect(canJump(106, 0, 0)).toBe(false);
    expect(canJump(200, 190, 50)).toBe(false);
  });
  it("decelerates without overshoot", () => {
    expect(approach(-1, 0, 2)).toBe(0);
    expect(approach(0, -4, 1)).toBe(-1);
  });
});
it("places reachable exits after the checkpoint in each campaign chapter", () => {
  for (const l of levels) {
    expect(l.exit.x).toBeGreaterThan(l.checkpoint.x);
    expect(l.exit.x).toBeLessThan(l.width);
    expect(l.exit.requires).toBe(l.objective.count);
  }
});
import { read, write } from "../src/core/storage";

it("preserves in-session progress when browser storage rejects writes", () => {
  const key = "quota-regression";
  vi.stubGlobal("localStorage", { setItem: () => { throw Error("quota"); } });
  try {
    write(key, { levelId: "roof-relay", checkpointId: "save" });
    expect(read(key, null)).toEqual({ levelId: "roof-relay", checkpointId: "save" });
  } finally { vi.unstubAllGlobals(); }
});
