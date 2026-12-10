import type { WorldScript } from "./world-script";
import type { BossPhase } from "./types";

export class BossEncounter {
  private current?: BossPhase;
  private next = 0;
  private queued?: string;
  private strike = 0;
  private openUntil = 0;
  constructor(
    private world: WorldScript,
    private phases: BossPhase[],
  ) {}

  tick(time: number) {
    const phase = this.phases.find((p) => !this.world.logic.done(p.goal));
    if (phase !== this.current) {
      this.current = phase;
      this.queued = undefined;
      this.strike = 0;
      this.next = time + 1800;
      this.openUntil = this.next;
    }
    const scene = this.world.scene;
    if (!phase || scene.inConversation) return;
    const targetId = this.world.doc.objectives.find(
      (g) => g.id === phase.goal,
    )?.target;
    const arena = this.world.doc.entities.find((e) => e.id === targetId);
    if (arena && Math.abs(scene.player.sprite.x - arena.x) > 310) {
      this.strike = 0;
      this.next = time + 1800;
      this.openUntil = this.next;
      return;
    }

    if (
      this.queued &&
      arena &&
      this.queued === arena.id &&
      Math.abs(scene.player.sprite.x - arena.x) <= this.reach(arena.width) &&
      time <= this.openUntil
    ) {
      this.world.logic.match("switch", this.queued);
      this.queued = undefined;
      return;
    }
    if (this.strike && time >= this.strike) {
      for (const action of phase.pattern) {
        const x = Math.min(
          this.world.doc.width - 70,
          scene.player.sprite.x + 85,
        );
        this.world.action(
          action.type === "shock" && action.x === undefined
            ? { ...action, x }
            : action,
        );
      }
      this.strike = 0;
      this.openUntil = time + (phase.weakness ?? phase.interval);
      this.next = time + phase.interval - phase.warning;
      if (phase.weakness)
        scene.bus.emit(
          "line",
          "The breaker is exposed. Press Interact to use it.",
        );
    } else if (!this.strike && time >= this.next) {
      this.strike = time + phase.warning;
      scene.bus.emit(
        "line",
        phase.label + " incoming. Jump or duck under the pulse.",
      );
      scene.bus.emit("audio", "detect");
    }
  }

  reach(width: number) {
    return width / 2 + 30;
  }
  handles(target: string) {
    return this.phases.some((phase) =>
      this.world.doc.objectives.some(
        (goal) => goal.id === phase.goal && goal.target === target,
      ),
    );
  }
  canUse(target: string) {
    const phase = this.phases.find((p) => !this.world.logic.done(p.goal));
    const goal = this.world.doc.objectives.find((g) => g.id === phase?.goal);
    if (
      !phase?.weakness ||
      goal?.target !== target ||
      this.world.scene.aliveTime <= this.openUntil
    )
      return true;
    this.queued = target;
    this.world.scene.bus.emit(
      "line",
      "The breaker is shielded. Wait for the pulse to pass.",
    );
    return false;
  }
}
