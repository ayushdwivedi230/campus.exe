import { cueShape, score, surfaceTone, zoneShape } from "./synthesis";
import type { Cue, LevelAudio, Music, Surface, WorldAudio } from "./content";

export const busNames = [
  "master",
  "music",
  "ambience",
  "dialogue",
  "narration",
  "sfx",
  "ui",
  "cinematic",
  "jumpscare",
] as const;
export type AudioBus = (typeof busNames)[number];
export const defaultVolumes: Record<AudioBus, number> = {
  master: 0.85,
  music: 0.42,
  ambience: 0.33,
  dialogue: 0.92,
  narration: 0.89,
  sfx: 0.58,
  ui: 0.42,
  cinematic: 0.57,
  jumpscare: 0.68,
};
type Layer = { source: AudioBufferSourceNode; gain: GainNode };
export class Mixer {
  ctx?: AudioContext;
  buses?: Record<AudioBus, GainNode>;
  private duck?: GainNode;
  private privateVolumes = { ...defaultVolumes };
  private volumesMuted = false;
  private theme?: Music;
  private layers: Layer[] = [];
  private daylight?: LevelAudio;
  private intensity = 0;
  private voices = new Set<{
    osc: AudioScheduledSourceNode;
    nodes: AudioNode[];
  }>();
  private noise?: AudioBuffer;
  private zoneDue = new Map<number, number>();
  private cache = new Map<string, AudioBuffer[]>();

  unlock() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      const buses = (this.buses = Object.fromEntries(
        busNames.map((name) => [name, ctx.createGain()]),
      ) as Record<AudioBus, GainNode>);
      this.duck = ctx.createGain();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.ratio.value = 8;
      buses.master.connect(limiter).connect(ctx.destination);
      for (const name of busNames.slice(1)) {
        buses[name].connect(
          name === "music" || name === "ambience" ? this.duck : buses.master,
        );
      }
      this.duck.connect(buses.master);
      this.configure(this.privateVolumes, this.volumesMuted);
      if (this.theme) this.startScore(this.theme);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
  }

  configure(volumes: Record<AudioBus, number>, muted: boolean) {
    this.privateVolumes = volumes;
    this.volumesMuted = muted;
    if (!this.ctx || !this.buses) return;
    for (const name of busNames)
      this.buses[name].gain.setTargetAtTime(
        name === "master" && muted ? 0 : volumes[name],
        this.ctx.currentTime,
        0.04,
      );
  }

  speaking(active: boolean) {
    if (this.ctx)
      this.duck?.gain.setTargetAtTime(
        active ? 0.35 : 1,
        this.ctx.currentTime,
        active ? 0.11 : 0.29,
      );
  }

  load(level: LevelAudio | undefined) {
    this.daylight = level;
    this.zoneDue.clear();
    this.intensity = 0;
    this.music(level?.theme);
  }

  music(theme?: Music) {
    if (this.theme?.key === theme?.key && this.layers.length) return;
    this.theme = theme;
    this.fadeScore();
    if (theme && this.ctx) this.startScore(theme);
  }

  private startScore(theme: Music) {
    const ctx = this.ctx!,
      output = this.buses!.music;
    let buffers = this.cache.get(theme.key);
    if (!buffers) {
      buffers = score(ctx, theme);
      if (this.cache.size >= 4)
        this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(theme.key, buffers);
    }
    const at = ctx.currentTime + 0.025;
    this.layers = buffers.map((buffer, index) => {
      const gain = ctx.createGain(),
        source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(index ? this.intensity : 1, at, 0.34);
      source.connect(gain).connect(output);
      source.start(at);
      source.addEventListener(
        "ended",
        () => {
          source.disconnect();
          gain.disconnect();
        },
        { once: true },
      );
      return { source, gain };
    });
  }

  private fadeScore() {
    if (!this.ctx) return;
    const at = this.ctx.currentTime;
    for (const { source, gain } of this.layers) {
      gain.gain.cancelScheduledValues(at);
      gain.gain.setTargetAtTime(0, at, 0.19);
      source.stop(at + 0.9);
    }
    this.layers = [];
  }

  world(state: WorldAudio) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const time = this.ctx.currentTime;
    this.intensity = state.intensity;
    this.layers[1]?.gain.gain.setTargetAtTime(state.intensity, time, 0.31);
    this.daylight?.zones.forEach((zone, index) => {
      const distance = zone.x - state.x;
      const gain = Math.max(0, 1 - Math.abs(distance) / zone.radius);
      if (gain < 0.06 || time < (this.zoneDue.get(index) ?? 0)) return;
      const shape = zoneShape[zone.sound];
      this.zoneDue.set(index, time + shape[2] + 0.7 + Math.random() * 2.6);
      this.tone(
        shape,
        "ambience",
        gain * 0.32,
        distance / zone.radius,
        state.hidden || !!zone.muffled,
        ["crowd", "whisper", "fan", "traffic"].includes(zone.sound),
      );
    });
  }

  play(
    cue: Cue,
    options: {
      bus?: AudioBus;
      surface?: Surface;
      gain?: number;
      pan?: number;
    } = {},
  ) {
    const shape = cueShape[cue];
    const pitch =
      (options.surface ? surfaceTone[options.surface] : 1) *
      (0.91 + Math.random() * 0.18);
    this.tone(
      [shape[0] * pitch, shape[1] * pitch, shape[2]],
      options.bus ?? "sfx",
      options.gain ?? 0.32,
      options.pan ?? 0,
      false,
      [
        "step",
        "slide",
        "creak",
        "throw",
        "break",
        "tear",
        "breath",
        "impact",
      ].includes(cue),
    );
    if (["checkpoint", "achievement", "finish", "collect"].includes(cue))
      this.tone(
        [shape[0] * 1.5, shape[1] * 1.15, shape[2] * 1.15],
        options.bus ?? "sfx",
        0.13,
        0,
        false,
      );
  }

  private tone(
    [from, to, length]: [number, number, number],
    bus: AudioBus,
    volume: number,
    pan: number,
    muffled: boolean,
    noise = false,
  ) {
    if (
      !this.ctx ||
      this.ctx.state !== "running" ||
      !this.buses ||
      this.voices.size >= 24
    )
      return;
    const ctx = this.ctx,
      gain = ctx.createGain(),
      filter = ctx.createBiquadFilter(),
      panner = ctx.createStereoPanner();
    let osc: AudioScheduledSourceNode;
    const time = ctx.currentTime;
    if (noise) {
      if (!this.noise) {
        this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++)
          samples[i] = Math.random() * 2 - 1;
      }
      const sample = ctx.createBufferSource();
      sample.buffer = this.noise;
      sample.loop = true;
      osc = sample;
      filter.type = "bandpass";
      filter.Q.value = 0.7;
      filter.frequency.setValueAtTime(Math.min(4200, from * 3.2), time);
      filter.frequency.exponentialRampToValueAtTime(
        Math.min(3000, to * 3),
        time + length,
      );
    } else {
      const tone = ctx.createOscillator();
      tone.type =
        bus === "ambience" ? "sine" : length > 0.28 ? "triangle" : "sine";
      tone.frequency.setValueAtTime(from, time);
      tone.frequency.exponentialRampToValueAtTime(to, time + length * 0.85);
      osc = tone;
      filter.frequency.value = 3300;
    }
    if (muffled) {
      const lowpass = ctx.createBiquadFilter();
      lowpass.frequency.value = 360;
      filter.connect(lowpass).connect(gain);
      osc.connect(filter);
      osc.addEventListener("ended", () => lowpass.disconnect(), { once: true });
    } else osc.connect(filter).connect(gain);
    panner.pan.value = Math.min(1, Math.max(-1, pan));
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, volume),
      time + 0.015,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    const active = { osc, nodes: [osc, filter, gain, panner] };
    this.voices.add(active);
    gain.connect(panner).connect(this.buses[bus]);
    osc.addEventListener(
      "ended",
      () => {
        this.voices.delete(active);
        active.nodes.forEach((node) => node.disconnect());
      },
      { once: true },
    );
    osc.start();
    osc.stop(time + length + 0.01);
  }

  resetEffects() {
    for (const { osc, nodes } of this.voices) {
      osc.stop();
      nodes.forEach((node) => node.disconnect());
    }
    this.voices.clear();
    this.speaking(false);
  }
}
