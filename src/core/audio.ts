import voiceLines from "../../tools/voice-lines.json";

export class AudioManager {
  ctx?: AudioContext;
  private dialogue = new Audio();
  private scare = new Audio("./voice/14.wav");

  speak(line: string) {
    const clip = voiceLines.indexOf(line);
    if (clip === -1 || !this.scare.paused) return;
    this.dialogue.pause();
    this.dialogue.src = "./voice/" + clip + ".wav";
    this.dialogue.volume = 0.83;
    void this.dialogue.play().catch(() => {});
  }

  playAttendanceScare() {
    this.dialogue.pause();
    this.scare.currentTime = 0;
    this.scare.volume = 1;
    void this.scare.play().catch(() => {});
  }

  stopVoice() {
    this.dialogue.pause();
    this.scare.pause();
  }
  unlock() {
    try {
      this.ctx ??= new AudioContext();
      void this.ctx.resume();
    } catch {
      /* Audio is optional. */
    }
  }
  play(cue: string, muted: boolean) {
    if (muted || !this.ctx || this.ctx.state !== "running") return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain();
    const hz =
      cue === "collect"
        ? 760
        : cue === "hit"
          ? 95
          : cue === "power"
            ? 410
            : 290;
    o.type = "triangle";
    o.frequency.setValueAtTime(hz, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(
      hz * (cue === "hit" ? 0.5 : 1.5),
      c.currentTime + 0.1,
    );
    g.gain.setValueAtTime(0.08, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.14);
    o.connect(g);
    g.connect(c.destination);
    o.start();
    o.stop(c.currentTime + 0.15);
  }
}
