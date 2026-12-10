import { playEvent } from "../../live/profile";
import { clipMarker } from "../../live/audience";
import { runMode } from "../../levels/campaign";
import type { CampusScene } from "../../game/scene";
import { createProp } from "../../game/world";
import {
  ComedyScheduler,
  resolveLine,
  type ComedyContext,
  type ComedyEvent,
} from "./model";
import { comedyEvents } from "./packs";

const session = new Set<string>();
const byId = new Map(comedyEvents.map((entry) => [entry.event.id, entry]));
export class ComedyDirector {
  private scheduler: ComedyScheduler;
  private nextCheck = 0;
  private checkpoint = "";
  private failures = 0;
  private active?: ComedyEvent;
  private until = 0;
  private pocket = 2;
  private origin = 0;
  private pending?: { id: string; until: number };

  constructor(
    private scene: CampusScene,
    seed: number,
  ) {
    this.scheduler = new ComedyScheduler(
      comedyEvents.map((e) => e.event),
      seed,
      runMode === "speedrun" || runMode === "daily"
        ? new Set<string>()
        : session,
    );
  }
  protect(ms = 4500) {
    this.scheduler.protect(this.scene.aliveTime, ms);
  }
  failed() {
    this.failures++;
    this.protect(13000);
    if (this.failures === 1 || this.failures === 3)
      this.request(this.failures === 1 ? "come-back-later" : "system-review");
  }
  request(id: string) {
    if (byId.has(id))
      this.pending = { id, until: this.scene.aliveTime + 10000 };
  }
  private context(): ComedyContext {
    const s = this.scene,
      p = s.player.sprite,
      d = s.level.document,
      settings = s.controls.settings;
    const nearby = [
      ...s.foes
        .filter((f) => f.sprite.active && f.sprite.visible)
        .map((f) => f.sprite),
      ...(s.actors?.actors
        .filter((a) => a.sprite.active && a.brain.temper === "hostile")
        .map((a) => a.sprite) ?? []),
    ];
    return {
      level: d?.id ?? s.level.name,
      chapter: d?.chapter ?? "",
      difficulty: d?.difficulty ?? "medium",
      objective:
        d?.objectives.find(
          (g) =>
            !g.optional &&
            s.script?.logic.available(g.id) &&
            !s.script.logic.done(g.id),
        )?.id ?? "",
      progress: (100 * p.x) / s.level.width,
      health: s.state.health,
      attendance: s.state.attendance,
      failures: this.failures,
      idle: s.aliveTime - s.idleSince,
      enemyDistance: Math.min(
        Infinity,
        ...nearby.map((a) => Math.abs(a.x - p.x)),
      ),
      humor: settings.humor,
      jumpscares: settings.jumpscares,
      reduced: settings.reduced,
      busy:
        s.inConversation ||
        s.ended ||
        s.player.hidden ||
        !!(
          d?.bossPhases ||
          s.level.boss ||
          d?.mechanics.some(
            (key) =>
              key === "attendance-boss" ||
              key === "principal-office" ||
              key === "hod-arena",
          )
        ) ||
        Math.abs(p.x - s.level.exit.x) < 180,
    };
  }
  tick() {
    const s = this.scene,
      t = s.aliveTime;
    if (
      this.active?.travel &&
      Math.abs(s.player.sprite.x - this.origin) >= this.active.travel
    )
      this.respond();
    if (this.active && t >= this.until) {
      if (this.active.stake && this.pocket > 0) {
        this.pocket = Math.max(0, this.pocket - this.active.stake);
        s.bus.emit(
          "line",
          "Snack tax collected. " + this.pocket + " bonus credits left.",
        );
      }
      this.clear();
    }
    const checkpoint = s.script?.checkpoint?.id ?? String(s.state.checkpoint);
    if (checkpoint !== this.checkpoint) {
      this.checkpoint = checkpoint;
      this.protect(11000);
    }
    if (this.pending && t >= this.pending.until) this.pending = undefined;
    if (t < this.nextCheck || this.active) return;
    this.nextCheck = t + 850;
    const c = this.context();
    if (c.busy || c.enemyDistance < 150) return;
    if (this.pending) {
      const entry = byId.get(this.pending.id);
      if (entry && this.scheduler.eligible(t, entry.event, c)) {
        this.pending = undefined;
        this.show(this.scheduler.play(t, entry.event), c);
      }
      return;
    }
    if (c.progress < 8 || c.progress > 88) return;
    const event = this.scheduler.pick(t, c, s.controls.settings.randomComedy);
    if (event) this.show(event, c);
  }
  private show(event: ComedyEvent, c: ComedyContext) {
    const s = this.scene,
      t = s.aliveTime,
      p = s.player.sprite;
    this.active = event;
    if (s.level.document)
      playEvent({ kind: "comedy", level: s.level.document.id, id: event.id });
    if (s.controls.settings.hud === "streamer")
      clipMarker(event.title, t / 1000);
    this.until = t + event.duration;
    this.origin = p.x;
    const profile = c.humor,
      line = byId.get(event.id)!.line;
    const mode =
      c.jumpscares === "off"
        ? "off"
        : c.reduced || s.controls.settings.reduceFlashes
          ? "soft"
          : c.jumpscares;
    s.bus.emit("comedy", {
      title: event.title,
      text: resolveLine(line, profile),
      speaker: event.speaker,
      portrait: event.portrait,
      entrance: event.entrance,
      effect: event.effect,
      mode,
      prompt: event.effect === "challenge" ? "Respond [Interact]" : undefined,
    });
    if (event.effect === "scare") {
      if (mode === "full") {
        if (s.controls.settings.screenShake) s.cameras.main.shake(130, 0.0015);
        s.bus.emit("audio", "creak");
      } else if (mode === "soft") s.bus.emit("audio", "notify");
    } else if (
      profile === "streamer" &&
      s.controls.settings.comedyBleeps &&
      line.hostel
    ) {
      s.bus.emit("audio", "bleep");
    } else s.bus.emit("audio", event.effect === "boost" ? "power" : "notify");
    switch (event.effect) {
      case "cover":
        s.concealUntil = Math.max(s.concealUntil, this.until);
        break;
      case "boost":
        s.state.battery = Math.min(100, s.state.battery + 22);
        break;
      case "slow":
        if (s.glitchUntil <= t && !s.level.puzzle) s.glitchUntil = t + 1650;
        break;
      case "awkward":
        s.player.perform("awkward", t, 1400);
        break;
      case "gravity":
        s.time.delayedCall(1400, () => {
          if (
            !this.active ||
            this.active !== event ||
            s.ended ||
            s.inConversation ||
            s.level.puzzle ||
            Math.abs(p.x - s.level.exit.x) < 210
          )
            return;
          const gravity = s.matter.world.localWorld.gravity;
          if (gravity.y !== 1.1) return;
          s.matter.world.setGravity(gravity.x, 1.24, gravity.scale);
          s.time.delayedCall(1300, () => {
            if (gravity.y === 1.24)
              s.matter.world.setGravity(gravity.x, 1.1, gravity.scale);
          });
        });
        break;
      case "platform": {
        const x = p.x + 145,
          y = 252;
        if (
          x > s.level.width - 210 ||
          s.props.some((o) => o.image.active && Math.abs(o.image.x - x) < 100)
        )
          break;
        const platform = createProp(s, {
          kind: "wall",
          x,
          y,
          width: 72,
          height: 12,
        }).image;
        s.time.delayedCall(4000, () => {
          const remove = () => {
            if (Math.abs(p.x - x) < 50 && p.y < y && p.y > y - 62)
              s.time.delayedCall(400, remove);
            else platform.destroy();
          };
          remove();
        });
        break;
      }
    }
  }
  respond() {
    if (this.active?.effect !== "challenge" || this.context().busy) return;
    this.pocket = Math.min(5, this.pocket + 1);
    this.scene.state.battery = Math.min(100, this.scene.state.battery + 12);
    this.scene.bus.emit("audio", "collect");
    this.scene.bus.emit("line", "Optional challenge complete. Battery +12%.");
    this.clear();
  }
  clear() {
    if (this.active) this.scene.bus.emit("comedy", undefined);
    this.active = undefined;
  }
}
