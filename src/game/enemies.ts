import Phaser from "phaser";
import { floor } from "../levels/campaign";
import type { spawnEnemy } from "./world";
export function advanceEnemy(
  foe: ReturnType<typeof spawnEnemy>,
  s: { x: number },
  hidden: boolean,
  collected: number,
  exitX: number,
  t: number,
  dt: number,
) {
  const e = foe.spec,
    f = foe.sprite;
  if (e.kind === "samosa") {
    if (collected) {
      f.setVisible(false);
      return false;
    }
    if (f.x < s.x + 320) f.x = Math.min(exitX - 170, f.x + dt * 0.205);
    f.y = floor - 23 + Math.sin(t / 95) * 3;
  } else if (e.kind === "ghost") {
    const dest =
      !hidden && Math.abs(s.x - e.x) < 240
        ? s.x
        : e.x + Math.sin(t / 1000) * e.range;
    f.x += Phaser.Math.Clamp(dest - f.x, -dt * 0.055, dt * 0.055);
    f.y = e.y + Math.sin(t / 450) * 10;
  } else {
    f.x = e.x + Math.sin(t / 800) * e.range;
    f.y = e.y + Math.sin(t / 380) * 12;
  }
  return true;
}
