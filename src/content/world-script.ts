import { playEvent } from "../live/profile";
import { BossEncounter } from "./boss";
import { AttendanceEncounter } from "./attendance";
import type { CampusScene } from "../game/scene";
import { label } from "../game/world";
import type { Pose } from "../game/characters";
import registry from "./registry.json";
import { music } from "./adapter";
import { Script, type Ledger } from "./logic";
import {
  contains,
  type DocumentLevel,
  type Entity,
  type Operation,
} from "./types";
export class WorldScript {
  readonly logic: Script;
  private boss?: BossEncounter;
  readonly attendance?: AttendanceEncounter;
  private collapseAt = Infinity;
  private collapseLaps = 0;
  private collapseTarget?: string;
  private second = 0;
  private prompt?: Entity;
  private restoring = true;
  private spotted = false;
  private betrayalRecorded = false;
  private inside = new Set<string>();
  private persisted = "";
  private chasing = new Set<string>();
  checkpoint?: Entity;
  locked = false;
  constructor(
    readonly scene: CampusScene,
    readonly doc: DocumentLevel,
    saved?: Ledger,
    checkpointId?: string,
  ) {
    if (doc.attendance)
      this.attendance = new AttendanceEncounter(scene, doc, doc.attendance);
    const pack = registry.eventPacks.find((p) => p.id === doc.eventPack);
    this.logic = new Script(doc, (a) => this.action(a), saved, [
      ...(pack?.events ?? []),
      ...doc.events,
    ]);
    this.checkpoint = doc.entities.find(
      (e) => e.kind === "checkpoint" && e.id === checkpointId,
    );
    for (const e of doc.entities) {
      if (e.kind === "switch")
        label(scene, e.x, e.y - 35, e.text ?? "INTERACT [E]");
      if (e.dormant) this.action({ type: "despawn", target: e.id });
    }
    for (const rule of this.logic.rules)
      if (this.logic.fired.has(rule.id))
        for (const a of rule.actions)
          if (
            [
              "spawn",
              "despawn",
              "door",
              "move",
              "hazard",
              "gravity",
              "chase",
              "phase",
              "collapse",
            ].includes(a.type)
          )
            this.action(a);
    this.restoring = false;
    if (doc.bossPhases) this.boss = new BossEncounter(this, doc.bossPhases);
    if (doc.mechanics.includes("attendance-boss"))
      scene.time.addEvent({
        delay: 5200,
        loop: true,
        callback: () => {
          if (
            scene.ended ||
            this.logic.complete ||
            !this.logic.done("stamp-phase")
          )
            return;
          this.action({
            type: "shock",
            x: Math.min(doc.width - 45, scene.player.sprite.x + 90),
          });
        },
      });
  }
  canCollect(id: string) {
    return !this.doc.objectives.some(
      (g) =>
        ["collect", "retrieve"].includes(g.type) &&
        (!g.target || g.target === id) &&
        !g.optional &&
        !this.logic.available(g.id),
    );
  }
  entity(id?: string) {
    return this.doc.entities.find((e) => e.id === id);
  }
  object(id?: string) {
    const s = this.scene;
    return (
      s.actors?.actors.find((a) => a.placement.entityId === id)?.sprite ??
      s.props.find((p) => "id" in p.spec && p.spec.id === id)?.image ??
      s.foes.find((p) => "id" in p.spec && p.spec.id === id)?.sprite ??
      (id === "player" ? s.player.sprite : undefined)
    );
  }
  action(a: Operation) {
    const s = this.scene,
      id = a.target ?? "",
      obj = this.object(id),
      v = a.value ?? 1;
    switch (a.type) {
      case "charge":
        s.state.battery = Math.max(
          this.doc.mechanics.includes("battery-blackout") ? 1 : 8,
          Math.min(100, v),
        );
        break;
      case "palette":
        s.cameras.main.setBackgroundColor(a.text ?? "#302541");
        s.bus.emit("audio", "switch");
        break;
      case "comedy":
        this.scene.comedy?.request(id);
        break;
      case "attendance":
        this.attendance?.change(v);
        break;
      case "haunt":
        this.attendance?.summon(a.text, v > 1);
        break;
      case "credits":
        if (this.doc.finale && this.doc.attendance) s.state.attendance = 75;
        s.bus.emit(
          "line",
          a.text ?? "Connection restored. Source: outside campus.",
        );
        if (!s.controls.settings.reduced)
          s.cameras.main.fadeFrom(460, 44, 24, 66);
        break;
      case "collapse":
        this.collapseAt = v === 0 ? Infinity : s.aliveTime + Math.max(5000, v);
        this.collapseTarget = a.target;
        break;
      case "spawn":
      case "despawn":
      case "hazard": {
        const actor = s.actors?.actors.find((n) => n.placement.entityId === id);
        const on = a.type === "spawn" || (a.type === "hazard" && v !== 0);
        obj?.setActive(on).setVisible(on);
        actor?.label.setVisible(on);
        const foe = s.foes.find((f) => f.sprite === obj);
        foe?.glow?.setVisible(on);
        foe?.percentage?.setVisible(on);
        foe?.bell?.setVisible(on);
        if (obj && "setCollidesWith" in obj)
          obj.setCollidesWith(on ? 0xffffffff : 0);
        break;
      }
      case "move":
      case "teleport": {
        const dest = obj ?? s.player.sprite;
        if (
          a.type === "move" &&
          a.text === "scurry" &&
          obj &&
          !this.restoring &&
          !s.controls.settings.reduced
        ) {
          const startX = dest.x,
            startY = dest.y;
          const legs = s.add.graphics().setDepth(4);
          s.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 650,
            onUpdate: (tween) => {
              const fraction = tween.getValue() ?? 1;
              dest.x = startX + (a.x! - startX) * fraction;
              dest.y =
                startY +
                (a.y! - startY) * fraction -
                Math.abs(Math.sin(fraction * Math.PI * 4)) * 13;
              legs.clear().lineStyle(5, 0x242033);
              for (const side of [-1, 1]) {
                const foot = Math.sin(fraction * Math.PI * 8) * side * 17;
                legs.lineBetween(
                  dest.x + side * 14,
                  dest.y + 42,
                  dest.x + side * 14 + foot,
                  dest.y + 63,
                );
              }
            },
            onComplete: () => {
              legs.destroy();
              dest.setPosition(a.x!, a.y!);
            },
          });
        } else dest.setPosition(a.x!, a.y!);
        const prop = s.props.find((o) => o.image === obj);
        if (prop) {
          prop.spec.x = a.x!;
          prop.spec.y = a.y!;
        }
        const foe = s.foes.find((f) => f.sprite === obj);
        if (foe) {
          foe.spec.x = a.x!;
          foe.spec.y = a.y!;
        }
        break;
      }
      case "animate":
        s.player.perform((a.text ?? "surprised") as Pose, s.aliveTime, 650);
        break;
      case "dialogue":
      case "cinematic": {
        const lines = registry.dialoguePacks.find(
          (p) => p.id === this.doc.dialoguePack,
        )?.lines as Record<string, string>;
        const settings = s.controls.settings;
        const line =
          (settings.locale === "hi" &&
            (settings.clean ? a.hindi : (a.edgy ?? a.hindi))) ||
          a.text ||
          lines?.[id] ||
          "";
        if (a.type === "cinematic" && s.cinematics)
          s.cinematics.play({
            caption: line,
            x: a.x ?? s.player.sprite.x,
            y: a.y ?? 220,
            entrance: "surprised",
            particles: true,
          });
        else s.bus.emit("line", line);
        break;
      }
      case "slow":
        if (!s.controls.settings.reduced && !s.controls.settings.reduceFlashes)
          s.cameras.main.flash(240, 145, 105, 190);
        s.glitchUntil = s.aliveTime + v;
        break;
      case "stun":
        s.actors?.actors
          .find((actor) => actor.placement.entityId === id)
          ?.brain.stun(s.aliveTime, v);
        break;
      case "shock": {
        const wave = s.add
          .circle(a.x ?? s.player.sprite.x, a.y ?? 318, 22)
          .setStrokeStyle(4, 0xffdc80)
          .setDepth(7);
        s.bus.emit("audio", "detect");
        s.tweens.add({
          targets: wave,
          scaleX: 7,
          alpha: 0,
          duration: 650,
          onComplete: () => {
            if (
              Math.abs(s.player.sprite.x - wave.x) < 145 &&
              s.player.sprite.y > 280 &&
              !s.player.low
            )
              s.hit(wave.x);
            wave.destroy();
          },
        });
        break;
      }
      case "bell-break":
        if (!s.controls.settings.reduced && !s.controls.settings.reduceFlashes)
          s.cameras.main.flash(350, 245, 200, 125);
        s.bus.emit("audio", "break");
        s.bus.emit(
          "line",
          "The bell cracks. Something inside whispers: Present, sir?",
        );
        s.bus.emit("voice", { id: "present", priority: 8 });
        break;
      case "gravity":
        s.matter.world.setGravity(0, Math.max(-3, Math.min(5, v)));
        break;
      case "door":
        if (id === s.level.exit.id) this.locked = !!v;
        else if (obj && "setSensor" in obj) obj.setSensor(!v);
        break;
      case "chase":
        this.chasing.add(id);
        break;
      case "scare":
        s.bus.emit("scare", a.text ?? "PRESENT, SIR?!");
        break;
      case "resource":
        s.state.battery = Math.max(0, Math.min(100, s.state.battery + v));
        break;
      case "checkpoint":
        this.checkpoint =
          this.entity(id) ??
          s.level.document?.entities.find((e) => e.kind === "checkpoint");
        s.state.checkpoint = true;
        s.save();
        break;
      case "phase":
        {
          const boss = s.foes.find((f) => f.spec.kind === "bell");
          if (boss)
            boss.spec.range = Math.max(
              0,
              (this.entity(id)?.range ?? 80) * Math.max(1, v),
            );
        }
        s.nextRing = 0;
        s.glitchUntil = s.aliveTime + 600;
        this.logic.signal("phase", id, v);
        break;
      case "music":
        s.bus.emit("contentMusic", music(id));
        break;
      case "power":
        s.state.power = !!v;
        break;
    }
  }
  choose(index: number) {
    const prompt = this.prompt;
    if (!prompt) return false;
    this.prompt = undefined;
    this.scene.bus.emit("npcDialogue", undefined);
    if (index >= 0 && index < prompt.choices!.length)
      this.logic.signal("choice", prompt.id + "-" + index);
    return true;
  }
  interact(x: number, y: number) {
    let handled = false;
    for (const e of this.doc.entities)
      if (
        contains(e, x, y) ||
        (this.boss?.handles(e.id) &&
          Math.abs(e.x - x) <= this.boss.reach(e.width) &&
          y >= 90 &&
          y <= 365)
      ) {
        const interactive = this.logic.rules.some(
          (rule) => rule.when === "interact" && rule.target === e.id,
        );
        this.logic.signal("interact", e.id);
        if (
          e.choices &&
          this.doc.mechanics.includes("stealth") &&
          this.spotted
        ) {
          this.scene.bus.emit(
            "line",
            "You were spotted. Return to the start to reset suspicion.",
          );
          handled = true;
          continue;
        }
        if (e.choices) {
          this.prompt = e;
          this.scene.bus.emit("npcDialogue", {
            actor: e.text ?? "Interaction",
            text: e.prompt ?? "",
            choices: e.choices,
          });
        }
        handled ||= e.kind === "switch" || !!e.choices || interactive || !!this.boss?.handles(e.id);
        if (e.kind === "switch" && (!this.boss || this.boss.canUse(e.id)))
          this.logic.match("switch", e.id);
      }
    return handled;
  }
  tick(t: number, dt: number) {
    const s = this.scene,
      p = s.player.sprite,
      logic = this.logic;
    this.boss?.tick(t);
    for (const id of this.chasing) {
      const f = s.foes.find((o) => "id" in o.spec && o.spec.id === id);
      if (f?.sprite.active) f.spec.x += Math.sign(p.x - f.spec.x) * dt * 0.09;
    }
    if (t >= this.collapseAt) {
      this.collapseAt = t + 14000;
      if (this.collapseTarget) {
        this.action({ type: "despawn", target: this.collapseTarget });
        this.collapseTarget = undefined;
      }
      s.state.battery = Math.max(12, s.state.battery - 22);
      s.bus.emit(
        "line",
        "A section gave way. Find the recovery station or take the exit.",
      );
      const x = Math.min(this.doc.width - 60, p.x + 140);
      this.action({ type: "shock", x });
      if (++this.collapseLaps >= 3) this.collapseAt = Infinity;
    }
    const seen = s.foes.some(
      (f) =>
        f.sprite.active &&
        f.sprite.visible &&
        !s.player.hidden &&
        !(
          f.spec.kind === "paper" &&
          (s.player.low || s.controls.active("down"))
        ) &&
        Math.abs(f.sprite.x - p.x) < 75 &&
        Math.abs(f.sprite.y - p.y) < (s.player.low ? 30 : 48),
    );
    const previouslySpotted = this.spotted;
    if (
      seen ||
      s.actors?.actors.some((a) =>
        ["alert", "chase", "attack"].includes(a.state),
      )
    )
      this.spotted = true;
    if (
      !previouslySpotted &&
      this.spotted &&
      this.doc.mechanics.includes("stealth")
    )
      s.bus.emit("line", "Spotted! Return to the start and try again.");
    if (p.x <= this.doc.entities.find((e) => e.kind === "spawn")!.x + 30)
      this.spotted = false;
    if (
      this.doc.id === "bro-exe-betrayal-arc" &&
      !this.betrayalRecorded &&
      logic.fired.has("oops")
    ) {
      this.betrayalRecorded = true;
      playEvent({ kind: "story", level: this.doc.id, id: "oops" });
    }
    for (const e of this.doc.entities) {
      if (!contains(e, p.x, p.y)) {
        this.inside.delete(e.id);
        continue;
      }
      if (this.inside.has(e.id)) continue;
      this.inside.add(e.id);
      logic.signal("enter", e.id);
      logic.match("reach", e.id);
      if (e.kind === "secret") {
        logic.match("discover", e.id);
        playEvent({ kind: "secret", level: this.doc.id, id: e.id });
      }
      if (!this.spotted) logic.match("undetected", e.id);
      if (!seen) logic.match("escape", e.id);
      if (
        e.kind === "checkpoint" &&
        this.checkpoint?.id !== e.id &&
        e.id !== s.level.checkpoint.id
      ) {
        this.checkpoint = e;
        s.state.checkpoint = true;
        s.save();
      }
    }
    for (const g of this.doc.objectives)
      if (g.type === "escort") {
        const npc = s.actors?.actors.find(
          (a) => a.placement.entityId === g.target,
        );
        if (
          npc &&
          this.logic.available(g.id) &&
          !this.logic.done(g.id) &&
          Math.abs(npc.sprite.x - p.x) < 210 &&
          Math.abs(npc.sprite.x - p.x) > 45
        )
          npc.sprite.x += Math.sign(p.x - npc.sprite.x) * dt * 0.14;
        if (npc && Math.abs(npc.sprite.x - s.level.exit.x) < 90)
          logic.advance(g.id);
      }
    if (t >= this.second + 1000) {
      this.second = t;
      logic.signal("timer", undefined, t / 1000);
      logic.signal("random");
      logic.match("survive");
      for (const g of this.doc.objectives)
        if (
          g.type === "resource" &&
          logic.available(g.id) &&
          !logic.done(g.id)
        ) {
          if (s.state.battery >= (g.threshold ?? 50)) logic.advance(g.id);
          else logic.progress[g.id] = 0;
        }
    }
    logic.signal("resource", "battery", s.state.battery);
    if (s.lock?.open) logic.match("puzzle");
    const now = JSON.stringify(logic.snapshot());
    if (this.persisted && this.persisted !== now) s.save();
    this.persisted = now;
  }
}
