import type { Ambient, Cue, Music, Surface } from "./content";
export const cueShape: Record<Cue, [number, number, number]> = {
  jump: [310, 620, 0.13],
  hit: [135, 44, 0.23],
  collect: [630, 1050, 0.18],
  power: [240, 880, 0.34],
  step: [120, 66, 0.075],
  land: [98, 40, 0.13],
  slide: [140, 38, 0.3],
  crouch: [175, 105, 0.09],
  door: [180, 88, 0.26],
  locker: [310, 95, 0.25],
  pickup: [280, 580, 0.1],
  throw: [430, 100, 0.2],
  break: [150, 37, 0.28],
  switch: [350, 450, 0.12],
  detect: [350, 760, 0.23],
  hide: [245, 105, 0.2],
  unlock: [315, 680, 0.3],
  checkpoint: [390, 900, 0.46],
  respawn: [185, 420, 0.4],
  finish: [360, 920, 0.53],
  achievement: [525, 1180, 0.55],
  stun: [290, 175, 0.28],
  creak: [121, 260, 0.44],
  impact: [182, 40, 0.4],
  tear: [2010, 270, 0.36],
  breath: [92, 66, 0.7],
  spark: [540, 1460, 0.48],
  notify: [520, 620, 0.17],
  bleep: [760, 760, 0.12],
};
export const surfaceTone: Record<Surface, number> = {
  tile: 1.45,
  wood: 0.82,
  grass: 0.63,
  concrete: 1,
  glitch: 2.05,
};
export const zoneShape: Record<Ambient, [number, number, number]> = {
  fan: [68, 96, 1.4],
  crowd: [310, 200, 0.7],
  utensils: [1200, 710, 0.12],
  printer: [420, 180, 0.45],
  bell: [510, 270, 1],
  whisper: [170, 96, 0.5],
  glitch: [610, 110, 0.25],
  traffic: [104, 53, 1.3],
  typing: [740, 430, 0.08],
};
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

// An eight-bar loop with two phase-aligned layers. Both layers run through transitions.
export function score(ctx: AudioContext, theme: Music) {
  const beat = 60 / theme.bpm,
    duration = 32 * beat,
    rate = 22050;
  const loop = ctx.createBuffer(2, Math.round(duration * rate), rate);
  const tension = ctx.createBuffer(2, loop.length, rate);
  const phrase = [0, 4, 7, 9, 7, 4, 2, 4, 0, 2, 4, 7, 9, 7, 4, 2];
  const harmony = theme.minor ? [0, 3, -2, -5] : [0, 5, 2, -5];
  for (let i = 0; i < loop.length; i++) {
    const t = i / rate,
      b = t / beat,
      step = Math.floor(b * 2),
      bar = Math.floor(b / 4);
    const base = theme.root + harmony[bar % 4];
    const note = phrase[(step + Math.floor(bar / 2) * 3) % phrase.length];
    const melody = hz(base + (theme.minor && note === 4 ? 3 : note) + 12);
    const pluck = (((b * 2) % 1) * beat) / 2,
      bassAge = (b % 2) * beat,
      drumAge = (b % 1) * beat;
    const attack = (age: number) => Math.min(1, age * 300);
    const bass =
      Math.sin(2 * Math.PI * hz(base - 12) * bassAge) *
      Math.exp(-bassAge * 5) *
      attack(bassAge) *
      0.27;
    const piano =
      (Math.sin(2 * Math.PI * melody * pluck) +
        0.2 * Math.sin(4 * Math.PI * melody * pluck)) *
      Math.exp(-pluck * 11) *
      attack(pluck) *
      0.17;
    const kick =
      Math.sin(2 * Math.PI * drumAge * (43 + 42 * Math.exp(-drumAge * 24))) *
      Math.exp(-drumAge * 19) *
      attack(drumAge) *
      0.42;
    const pulse =
      Math.sin(2 * Math.PI * hz(base + 7) * pluck) *
      attack(pluck) *
      Math.exp(-pluck * 19) *
      0.22;
    loop.getChannelData(0)[i] = bass + piano;
    loop.getChannelData(1)[i] = bass + piano * (step % 2 ? 0.75 : 1.12);
    tension.getChannelData(0)[i] = kick + pulse;
    tension.getChannelData(1)[i] = kick - pulse * 0.65;
  }
  return [loop, tension];
}
