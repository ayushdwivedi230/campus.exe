import type { CampusScene } from "../game/scene";
import type { spawnEnemy } from "../game/world";
import { pose } from "../game/characters";
import { read, write } from "../core/storage";
import { preview } from "../levels/campaign";
import {
  attendanceTier,
  contains,
  type AttendanceConfig,
  type DocumentLevel,
} from "./types";

type Foe = ReturnType<typeof spawnEnemy>;

export class AttendanceEncounter {
  private pursuitUntil = 0;
  private nextPursuit = 0;
  private assistUntil = 0;
  private mistakeAt = -Infinity;
  private visits: string[];
  constructor(
    private scene: CampusScene,
    private doc: DocumentLevel,
    private config: AttendanceConfig,
  ) {
    this.visits = preview
      ? []
      : read<string[]>("attendance-memory." + doc.chapter, []);
  }
  handles(foe: Foe) {
    return "id" in foe.spec && foe.spec.id === this.config.ghost;
  }
  change(amount: number) {
    const state = this.scene.state;
    state.attendance = Math.max(
      0,
      Math.min(100, (state.attendance ?? this.config.initial) + amount),
    );
    this.scene.save();
  }
  mistake(t: number) {
    if (t - this.mistakeAt < 3000) return;
    this.mistakeAt = t;
    this.pursuitUntil = t;
    this.nextPursuit = t + 5500;
    this.change(-3);
    this.scene.bus.emit(
      "line",
      "Attendance Ghost: Even your respawn was late.",
    );
  }
  summon(text: string | undefined, assist: boolean) {
    const s = this.scene,
      p = s.player.sprite,
      foe = s.foes.find((f) => this.handles(f));
    if (!foe) return;
    foe.sprite
      .setActive(true)
      .setVisible(true)
      .setPosition(Math.min(s.level.width - 35, p.x + 145), p.y - 41);
    foe.glow?.setVisible(true);
    foe.percentage?.setVisible(true);
    if (assist) {
      this.assistUntil = s.aliveTime + 10000;
      s.state.power = true;
      s.state.battery = Math.max(65, s.state.battery);
    } else {
      this.pursuitUntil = s.aliveTime + 2800;
      this.nextPursuit = s.aliveTime + 6600;
    }
    s.bus.emit(
      "line",
      text ??
        (this.visits.length
          ? "Attendance Ghost: You again. I remembered your roll number."
          : "Attendance Ghost: Bhai, college mein admission liya hai ya guest appearance dene aaya hai?"),
    );
    if (!this.visits.includes(this.doc.id)) {
      this.visits.push(this.doc.id);
      if (!preview) write("attendance-memory." + this.doc.chapter, this.visits);
    }
  }
  update(foe: Foe, t: number, dt: number) {
    const s = this.scene,
      p = s.player.sprite,
      f = foe.sprite;
    const score = s.state.attendance ?? this.config.initial,
      tier = attendanceTier(score, this.config.thresholds);
    const safe =
      s.player.hidden ||
      this.doc.entities.some(
        (e) => this.config.safe.includes(e.id) && contains(e, p.x, p.y),
      );
    if (safe || tier === 0 || t < this.assistUntil) this.pursuitUntil = t;
    else if (
      t >= this.nextPursuit &&
      t >= this.pursuitUntil &&
      Math.abs(f.x - p.x) < (tier === 1 ? 200 : 400)
    ) {
      this.pursuitUntil = t + [0, 1600, 3000, 4800][tier];
      this.nextPursuit = this.pursuitUntil + [0, 7600, 5400, 3600][tier];
      s.bus.emit("audio", "detect");
    }
    const chasing = t < this.pursuitUntil && !safe && tier > 0;
    const targetX = chasing ? p.x : p.x - 105;
    const speed = chasing ? [0, 0.075, 0.112, 0.18][tier] : 0.095;
    const step = speed * dt;
    f.x = Math.max(
      25,
      Math.min(
        s.level.width - 25,
        f.x + Math.max(-step, Math.min(step, targetX - f.x)),
      ),
    );
    f.y = chasing
      ? p.y - 21
      : p.y - 56 + (s.controls.settings.reduced ? 0 : Math.sin(t / 350) * 7);
    f.setAlpha(safe ? 0.42 : 1).setTint(
      tier === 0 ? 0xb5ffe1 : tier === 3 ? 0xffa4b4 : 0xffffff,
    );
    pose(f, s.speaker === "ghost" ? "speak" : "float");
    foe.glow?.setPosition(f.x, f.y).setAlpha(chasing ? 0.7 : 0.24);
    foe.percentage
      ?.setPosition(f.x + 25, f.y - 36)
      .setText(score.toFixed(2) + "%");
    if (chasing && Math.abs(f.x - p.x) < 24 && t - foe.hitAt > 1800) {
      foe.hitAt = t;
      s.hit(f.x);
    }
    return chasing ? 0.7 : 0;
  }
}
