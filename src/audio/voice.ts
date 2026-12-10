import {
  captions,
  lines,
  voices,
  type VoiceId,
  type VoiceRequest,
} from "./content";
import type { Mixer } from "./mixer";

export interface Subtitle {
  id: VoiceId;
  speaker: string;
  text: string;
  role: string;
  fallback?: boolean;
}
type Job = Required<VoiceRequest> & { done: () => void };
const asset = (id: VoiceId) => "./audio/voice/" + id + ".mp3";
export class VoicePlayer {
  private media = new Audio();
  private source?: MediaElementAudioSourceNode;
  private analyser?: AnalyserNode;
  private current?: Job;
  private pending: Job[] = [];
  private cleanup?: () => void;
  private active = true;
  private last?: VoiceId;
  private paused = false;
  private subtitle?: Subtitle;
  private audioAllowed = true;
  private invalid = new Set<VoiceId>();
  private preloaded = new Map<VoiceId, HTMLAudioElement>();
  private data = new Uint8Array(128);
  onSubtitle?: (caption?: Subtitle) => void;

  constructor(private mixer: Mixer) {}
  preload(ids: VoiceId[]) {
    for (const id of ids) {
      if (this.preloaded.has(id)) continue;
      const track = new Audio(asset(id));
      track.preload = "auto";
      this.preloaded.set(id, track);
    }
  }

  position() {
    return this.media.duration > 0 ? Math.min(1, this.media.currentTime / this.media.duration) : 0;
  }

  sample() {
    if (!this.analyser || this.media.paused) return 0;
    this.analyser.getByteTimeDomainData(this.data);
    return Math.min(
      1,
      this.data.reduce((sum, v) => sum + Math.abs(v - 128), 0) /
        this.data.length /
        12,
    );
  }

  unlock() {
    const ctx = this.mixer.ctx;
    if (!ctx || this.source) return;
    this.source = ctx.createMediaElementSource(this.media);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.source.connect(this.analyser);
  }

  configure(allowed: boolean) {
    if (this.audioAllowed === allowed) return;
    this.audioAllowed = allowed;
    if (!allowed) this.reset(false);
  }

  speakText(text: string) {
    const id = captions.get(text);
    if (id && id !== "slip-find" && id !== "box-place")
      void this.say({ id, priority: id === "respawn" ? 1 : 2 });
  }

  say({ id, priority = 3, interruptible = true }: VoiceRequest) {
    return new Promise<void>((done) => {
      if (
        !this.active ||
        this.current?.id === id ||
        this.pending.some((job) => job.id === id)
      ) {
        done();
        return;
      }
      const job = { id, priority, interruptible, done };
      this.pending.push(job);
      this.pending.sort((a, b) => b.priority - a.priority);
      if (this.pending.length > 6) this.pending.pop()?.done();
      if (this.current?.interruptible && priority > this.current.priority)
        this.finish();
      else this.next();
    });
  }

  private show(caption?: Subtitle) {
    this.subtitle = caption;
    this.onSubtitle?.(caption);
  }

  private next() {
    if (this.paused || this.current || !this.active) return;
    const job = this.pending.shift();
    if (!job) return;
    this.current = job;
    const entry = lines[job.id];
    const speaker = String(voices[entry.role as keyof typeof voices][0]);
    const caption = {
      id: job.id,
      speaker,
      text: entry.subtitle,
      role: entry.role,
    };
    let timer: ReturnType<typeof setTimeout>;
    const playing = () => {
      clearTimeout(timer);
      this.show(caption);
      this.mixer.speaking(true);
    };
    const fallback = () => {
      if (this.current !== job) return;
      clearTimeout(timer);
      this.media.pause();
      this.mixer.speaking(false);
      this.show({ ...caption, fallback: true });
      timer = setTimeout(
        () => this.finish(),
        Math.min(4200, 1300 + caption.text.length * 25),
      );
    };
    const fail = () => {
      if (this.media.error?.code === 4) this.invalid.add(job.id);
      fallback();
    };
    const ended = () => {
      this.last = job.id;
      this.finish();
    };
    this.cleanup = () => {
      clearTimeout(timer);
      this.media.removeEventListener("playing", playing);
      this.media.removeEventListener("ended", ended);
      this.media.removeEventListener("error", fail);
    };
    if (
      !this.audioAllowed ||
      this.invalid.has(job.id) ||
      !this.source ||
      !this.analyser
    ) {
      fallback();
      return;
    }
    this.analyser.disconnect();
    const route =
      job.priority >= 9
        ? "jumpscare"
        : entry.role === "narrator"
          ? "narration"
          : "dialogue";
    this.analyser.connect(this.mixer.buses![route]);
    this.media.addEventListener("playing", playing, { once: true });
    this.media.addEventListener("ended", ended, { once: true });
    this.media.addEventListener("error", fail, { once: true });
    this.media.src = asset(job.id);
    timer = setTimeout(fallback, 2500);
    void this.media.play().catch(fallback);
  }

  private finish(advance = true) {
    const job = this.current;
    this.current = undefined;
    this.cleanup?.();
    this.cleanup = undefined;
    this.media.pause();
    this.show();
    this.mixer.speaking(false);
    job?.done();
    if (advance) this.next();
  }

  pause(on: boolean) {
    this.paused = on;
    if (on) this.media.pause();
    else if (
      this.current &&
      this.subtitle &&
      !this.subtitle.fallback &&
      this.audioAllowed
    )
      void this.media.play().catch(() => this.finish());
    else this.next();
  }

  skip() {
    if (this.current) this.finish();
  }
  replay() {
    if (this.last) void this.say({ id: this.last });
  }
  reset(release = true) {
    for (const job of this.pending) job.done();
    this.pending = [];
    this.finish(false);
    if (release) {
      this.last = undefined;
      for (const entry of this.preloaded.values()) {
        entry.removeAttribute("src");
        entry.load();
      }
      this.preloaded.clear();
      this.media.removeAttribute("src");
      this.media.load();
    }
  }
  destroy() {
    this.active = false;
    this.reset();
    this.source?.disconnect();
    this.analyser?.disconnect();
  }
}
