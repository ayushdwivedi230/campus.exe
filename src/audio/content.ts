import catalog from "./catalog.json";
export type VoiceId = keyof typeof catalog.lines;
export const voices = catalog.voices;
export const lines = catalog.lines;
export const captions = new Map(
  (Object.keys(lines) as VoiceId[]).map((id) => [lines[id].subtitle, id]),
);

export type Surface = "tile" | "wood" | "grass" | "concrete" | "glitch";
export type Cue =
  | "jump"
  | "hit"
  | "collect"
  | "power"
  | "step"
  | "land"
  | "slide"
  | "crouch"
  | "door"
  | "locker"
  | "pickup"
  | "throw"
  | "break"
  | "switch"
  | "detect"
  | "hide"
  | "unlock"
  | "checkpoint"
  | "respawn"
  | "finish"
  | "achievement"
  | "stun"
  | "creak"
  | "impact"
  | "tear"
  | "breath"
  | "spark"
  | "bleep"
  | "notify";
export type Ambient =
  | "fan"
  | "crowd"
  | "utensils"
  | "printer"
  | "bell"
  | "whisper"
  | "glitch"
  | "traffic"
  | "typing";
export interface Zone {
  x: number;
  radius: number;
  sound: Ambient;
  muffled?: boolean;
}
export interface Music {
  key: string;
  bpm: number;
  root: number;
  minor?: boolean;
}
export interface LevelAudio {
  theme: Music;
  zones: Zone[];
  surface: Surface;
  checkpoints: VoiceId[];
  intro?: VoiceId[];
  deskBanter?: [VoiceId, VoiceId, VoiceId];
  lockerScare?: [VoiceId, VoiceId];
  reactions?: Partial<Record<"ghost" | "paper" | "samosa" | "bell", VoiceId>>;
}
export type VoiceRequest = {
  id: VoiceId;
  priority?: number;
  interruptible?: boolean;
};
export type WorldAudio = { x: number; intensity: number; hidden: boolean };
export const endingMusic = {
  farewell: { key: "farewell", bpm: 72, root: 55, minor: true },
  credits: { key: "credits", bpm: 92, root: 60 },
  outro: { key: "outro", bpm: 115, root: 53 },
} satisfies Record<string, Music>;
