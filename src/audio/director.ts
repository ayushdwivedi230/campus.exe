import { Mixer } from "./mixer";
import { VoicePlayer } from "./voice";
import type { LevelAudio, VoiceId, VoiceRequest } from "./content";
import type { Settings } from "../core/settings";
export class GameAudio {
  readonly mix = new Mixer();
  readonly voice = new VoicePlayer(this.mix);
  private generation = 0;
  private timeout?: ReturnType<typeof setTimeout>;
  private cooldown = 0;
  settings?: Settings;

  configure(settings: Settings) {
    this.settings = settings;
    this.mix.configure(settings.volumes, settings.muted);
    this.voice.configure(settings.voices && !settings.muted);
  }

  unlock() {
    try {
      this.mix.unlock();
      this.voice.unlock();
    } catch {
      /* Visual cues remain available when audio initialization fails. */
    }
  }

  chapter(level?: LevelAudio) {
    this.cancel();
    this.mix.load(level);
    if (level)
      this.voice.preload([
        ...new Set<VoiceId>([
          "present",
          ...level.checkpoints,
          ...(level.intro ?? []),
          ...(level.lockerScare ?? []),
        ]),
      ]);
  }

  cancel() {
    this.generation++;
    clearTimeout(this.timeout);
    this.timeout = undefined;
    this.cooldown = 0;
    this.voice.reset();
    this.mix.resetEffects();
  }

  pause(on: boolean) {
    this.voice.pause(on);
    if (on && this.mix.ctx?.state === "running")
      void this.mix.ctx.suspend().catch(() => {});
    if (!on && this.mix.ctx?.state === "suspended")
      void this.mix.ctx.resume().catch(() => {});
  }

  scare(
    reveal: () => void,
    first: VoiceRequest | null = {
      id: "present",
      priority: 9,
      interruptible: false,
    },
    response?: VoiceRequest,
  ) {
    if (
      this.settings?.jumpscares === "off" ||
      this.timeout ||
      performance.now() < this.cooldown
    )
      return;
    const soft = this.settings?.jumpscares === "soft";
    const gen = this.generation;
    this.cooldown = performance.now() + 2400;
    this.mix.speaking(true);
    if (!soft) this.mix.play("creak", { bus: "cinematic", gain: 0.22 });
    this.timeout = setTimeout(
      () => {
        this.timeout = undefined;
        if (this.generation !== gen) return;
        reveal();
        if (!soft) this.mix.play("impact", { bus: "jumpscare", gain: 0.3 });
        void (first ? this.voice.say(first) : Promise.resolve()).then(() => {
          if (this.generation !== gen) return;
          if (response) void this.voice.say(response);
          else this.mix.speaking(false);
        });
      },
      soft ? 50 : 310,
    );
  }

  destroy() {
    this.cancel();
    this.voice.destroy();
    if (this.mix.ctx) void this.mix.ctx.close().catch(() => {});
  }
}
