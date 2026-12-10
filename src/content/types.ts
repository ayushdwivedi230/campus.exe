import type { EntityKind } from "../core/model";
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export type Kind =
  | EntityKind
  | "spawn"
  | "exit"
  | "checkpoint"
  | "item"
  | "region"
  | "npc"
  | "enemy"
  | "boss"
  | "tile"
  | "switch"
  | "secret";
export interface Entity extends Rect {
  id: string;
  kind: Kind;
  ref?: string;
  range?: number;
  health?: number;
  text?: string;
  temper?: "neutral" | "friendly" | "hostile";
  dormant?: boolean;
  choices?: string[];
  prompt?: string;
}
export interface Goal {
  id: string;
  type: string;
  title: string;
  target?: string;
  count?: number;
  after?: string[];
  anyOf?: string[];
  optional?: boolean;
  hidden?: boolean;
  threshold?: number;
  requiresFlag?: string;
  steps?: string[];
}
export interface Operation {
  type: string;
  target?: string;
  value?: number;
  x?: number;
  y?: number;
  text?: string;
  hindi?: string;
  edgy?: string;
}
export interface Rule {
  id: string;
  when: string;
  target?: string;
  value?: number;
  actions: Operation[];
}
export interface AttendanceConfig {
  initial: number;
  thresholds: [number, number, number];
  ghost: string;
  safe: string[];
}
export interface BossPhase {
  goal: string;
  label: string;
  interval: number;
  warning: number;
  weakness?: number;
  pattern: Operation[];
}
export interface DocumentLevel {
  bossPhases?: BossPhase[];
  attendance?: AttendanceConfig;
  id: string;
  version: string;
  chapter: string;
  title: string;
  description: string;
  difficulty: string;
  theme: string;
  width: number;
  height: number;
  camera: Rect;
  entities: Entity[];
  objectives: Goal[];
  completion: string[];
  events: Rule[];
  dialoguePack: string;
  eventPack: string;
  assetBundle: string;
  music: string;
  seed: number;
  parTime: number;
  rewards: string[];
  prerequisites: string[];
  mechanics: string[];
  goalCount: number;
  puzzle?: { plate: number; gate: number };
  finale?: boolean;
  legacy?: boolean;
}
export const contains = (r: Rect, x: number, y: number) =>
  Math.abs(r.x - x) <= r.width / 2 && Math.abs(r.y - y) <= r.height / 2;

export function attendanceTier(
  score: number,
  [pass, watch, danger]: AttendanceConfig["thresholds"],
) {
  return score >= pass ? 0 : score >= watch ? 1 : score >= danger ? 2 : 3;
}
