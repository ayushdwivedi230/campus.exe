import { distance, type Point } from "./brain";
export type Weapon = "backpack" | "paper" | "pillow" | "chalk";
export const weapons: Record<
  Weapon,
  { reach: number; stun: number; speed: number; color: number }
> = {
  backpack: { reach: 74, stun: 480, speed: 0, color: 0xeb84b3 },
  paper: { reach: 370, stun: 310, speed: 0.46, color: 0xf8daa3 },
  pillow: { reach: 64, stun: 820, speed: 0, color: 0xd8c6ff },
  chalk: { reach: 280, stun: 285, speed: 0.55, color: 0xf1e9c9 },
};
export function canStrike(
  from: Point,
  to: Point,
  range: number,
  clear: boolean,
) {
  return clear && distance(from, to) <= range;
}
export function hitPoints(hp: number, damage = 1) {
  return Math.max(0, hp - damage);
}
export function playerNoise(
  speed: number,
  airborne: boolean,
  crouched: boolean,
  action: boolean,
) {
  return action
    ? 1
    : airborne
      ? 0.12
      : crouched
        ? 0.19
        : Math.abs(speed) > 6
          ? 0.9
          : Math.abs(speed) > 0.5
            ? 0.42
            : 0;
}
