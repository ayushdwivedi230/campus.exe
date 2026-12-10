import type Phaser from "phaser";
import type { CampusScene } from "./scene";
import type { Pose } from "./characters";
import type { Cue, LevelAudio } from "../audio/content";

export interface Shot {
  x: number;
  y: number;
  caption: string;
  duration?: number;
  entrance?: Pose;
  cue?: Cue;
  music?: LevelAudio;
  particles?: boolean;
}
export class Cinematics {
  private last?: Shot;
  private timer?: Phaser.Time.TimerEvent;
  constructor(private scene: CampusScene) {}
  play(shot: Shot) {
    this.skip();
    const s = this.scene,
      camera = s.cameras.main,
      reduced = s.controls.settings.reduced;
    this.last = shot;
    if (shot.caption) s.bus.emit("line", shot.caption);
    if (shot.cue) s.bus.emit("audio", shot.cue);
    if (shot.music) s.bus.emit("contentMusic", shot.music);
    if (shot.entrance) s.player.perform(shot.entrance, s.aliveTime, 500);
    if (!reduced) {
      camera.stopFollow();
      camera.pan(shot.x, shot.y, 480, "Sine.easeInOut");
      if (
        shot.particles &&
        !s.controls.settings.reduceFlashes &&
        s.controls.settings.graphics === "standard"
      ) {
        for (let i = 0; i < 8; i++) {
          const point = s.add
            .circle(
              shot.x + (i - 3.5) * 9,
              shot.y + ((i * 11) % 23),
              2,
              0xffd787,
              0.8,
            )
            .setDepth(7);
          s.tweens.add({
            targets: point,
            alpha: 0,
            y: shot.y - 40,
            duration: 550 + i * 24,
            onComplete: () => point.destroy(),
          });
        }
      }
    }
    s.bus.emit("cinematic", true);
    this.timer = s.time.delayedCall(shot.duration ?? 900, () => this.skip());
  }
  skip() {
    if (!this.timer) return;
    this.timer.remove(false);
    this.timer = undefined;
    const s = this.scene,
      camera = s.cameras.main;
    camera.panEffect.reset();
    camera.startFollow(s.player.sprite, true, 0.12, 0.15);
    s.bus.emit("cinematic", false);
  }
  replay() {
    if (this.last) this.play(this.last);
  }
}
