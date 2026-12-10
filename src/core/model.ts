import type { Placement } from "../actors/roster";
import type { Weapon } from "../actors/combat";
import type { DialoguePrompt } from "../actors/characters";
import type {
  Cue,
  LevelAudio,
  Surface,
  VoiceRequest,
  WorldAudio,
} from "../audio/content";
export type Action =
  | "left"
  | "right"
  | "jump"
  | "sprint"
  | "down"
  | "interact"
  | "attack"
  | "power"
  | "dash"
  | "pause";
export type EntityKind =
  | "desk"
  | "chair"
  | "box"
  | "locker"
  | "door"
  | "moving"
  | "breakable"
  | "falling"
  | "bounce"
  | "wall";
export interface Placed {
  x: number;
  y: number;
}
export interface Interactable extends Placed {
  kind: EntityKind;
  width: number;
  height: number;
}
export interface Enemy extends Placed {
  kind: "ghost" | "paper" | "samosa" | "bell";
  range: number;
}
export interface Boss extends Enemy {
  kind: "bell";
  health: number;
}
export interface Hazard extends Placed {
  kind: "falling" | "breakable";
}
export interface Checkpoint extends Placed {
  id: string;
}
export interface Portal extends Placed {
  id?: string;
  requires: number;
}
export interface Objective {
  title: string;
  detail: string;
  count: number;
}
export interface Trigger {
  x: number;
  line: string;
  voice?: VoiceRequest;
}
export interface Level {
  document?: import("../content/types").DocumentLevel;
  backdrop: string;
  npcs?: Placement[];
  audio?: LevelAudio;
  name: string;
  location: string;
  width: number;
  objective: Objective;
  items: Placed[];
  props: Interactable[];
  enemies: Enemy[];
  boss?: Boss;
  puzzle?: { plate: number; gate: number };
  checkpoint: Checkpoint;
  exit: Portal;
  triggers: Trigger[];
}
export interface Snapshot {
  level: number;
  collected: number;
  health: number;
  battery: number;
  stamina?: number;
  attendance?: number;
  deaths?: number;
  seconds?: number;
  bossProgress?: string;
  x: number;
  checkpoint: boolean;
  power: boolean;
  hidden: boolean;
}
export type Signals = {
  hud: Snapshot;
  cinematic: boolean;
  cinematicCommand: "skip" | "replay";
  comedy: import("../content/comedy/model").ComedyCue | undefined;
  comedyRespond: boolean;
  line: string;
  ready: boolean;
  pause: boolean;
  finish: number;
  rank: { seconds: number };
  audio: Cue | { cue: Cue; surface?: Surface };
  audioWorld: WorldAudio;
  voice: VoiceRequest;
  chapter: number;
  contentMusic: LevelAudio;
  actorDefeated: string;
  objectiveText: string;
  speaker: string | undefined;
  lockerScare: { first: VoiceRequest; response: VoiceRequest };
  command: Action;
  scare: string;
  npcDialogue: DialoguePrompt | undefined;
  npcChoose: number;
  arenaSpawn: Placement;
  arenaDebug: boolean;
  arenaClear: boolean;
  arenaWeapon: Weapon;
  arenaHud: {
    vitals: number;
    tokens: number;
    hidden: boolean;
    actors: number;
    flags: string[];
    trust: Record<string, number>;
  };
};
export class Bus {
  private target = new EventTarget();
  on<K extends keyof Signals>(key: K, fn: (value: Signals[K]) => void) {
    const cb = (e: Event) => fn((e as CustomEvent).detail);
    this.target.addEventListener(key, cb);
    return () => this.target.removeEventListener(key, cb);
  }
  emit<K extends keyof Signals>(key: K, value: Signals[K]) {
    this.target.dispatchEvent(new CustomEvent(key, { detail: value }));
  }
}
export const initial = (level = 0): Snapshot => ({
  level,
  collected: 0,
  health: 3,
  battery: 100,
  x: 0,
  checkpoint: false,
  power: true,
  hidden: false,
});
