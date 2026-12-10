import type { Humor } from "../content/comedy/model";
import { normalizeAppearance, type Appearance } from "../actors/appearance";
import { defaultVolumes, type AudioBus } from "../audio/mixer";
import type { Action } from "./model";
import { read } from "./storage";
export const defaults: Record<Action, string[]> = {
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  jump: ["Space"],
  sprint: ["ShiftLeft", "ShiftRight"],
  down: ["KeyS", "ArrowDown"],
  interact: ["KeyE"],
  attack: ["KeyF"],
  power: ["KeyQ"],
  dash: ["KeyX"],
  pause: ["Escape"],
};
export type Settings = {
  muted: boolean;
  appearance: Appearance;
  voices: boolean;
  volumes: Record<AudioBus, number>;
  jumpscares: "full" | "soft" | "off";
  subtitles: boolean;
  subtitleSize: number;
  clean: boolean;
  humor: Humor;
  randomComedy: boolean;
  comedyBleeps: boolean;
  reduced: boolean;
  screenShake: boolean;
  highContrast: boolean;
  graphics: "low" | "standard";
  gamepad: boolean;
  touchSize: number;
  hud: "full" | "streamer" | "minimal";
  reduceFlashes: boolean;
  locale: "en" | "hi";
  bindings: Record<Action, string[]>;
};
export function loadSettings(): Settings {
  const s = read<Partial<Settings>>("settings", {});
  return {
    muted: false,
    voices: true,
    jumpscares: "full",
    subtitles: true,
    subtitleSize: 1,
    clean: true,
    randomComedy: true,
    comedyBleeps: false,
    screenShake: true,
    highContrast: false,
    graphics: "standard",
    gamepad: true,
    touchSize: 1,
    hud: "full",
    reduceFlashes: matchMedia("(prefers-reduced-motion: reduce)").matches,
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    locale: "en",
    ...s,
    humor: s.humor ?? (s.clean === false ? "hostel" : "clean"),
    appearance: normalizeAppearance(s.appearance),
    volumes: { ...defaultVolumes, ...s.volumes },
    bindings: { ...defaults, ...s.bindings },
  };
}
