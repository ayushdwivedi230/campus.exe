import { read, write } from "../core/storage";
import Phaser from "phaser";
import type { Bus } from "../core/model";
import { characterPath, pose, type Pose } from "../game/characters";
import { floor } from "../levels/campaign";
import {
  Brain,
  distance,
  insideZone,
  type Point,
  type State,
  type Target,
} from "./brain";
import {
  roster,
  type CharacterId,
  type Placement,
  type Choice,
} from "./roster";
import { canStrike, hitPoints, weapons, type Weapon } from "./combat";

const animated = new Set([
  "attendance-ghost",
  "backbencher",
  "bro-exe",
  "principal",
  "samosa-goblin",
]);
export function preloadRoster(scene: Phaser.Scene, ids: CharacterId[]) {
  for (const id of new Set(ids.map((id) => roster[id].art))) {
    const key = "actor-art:" + id;
    if (!scene.textures.exists(key))
      scene.load.image(key, characterPath(id, "sprite"));
  }
}
export type DialoguePrompt = { actor: string; text: string; choices: string[] };
type Zone = {
  x: number;
  y: number;
  width: number;
  height: number;
  safe?: boolean;
};
type Contact = {
  damage: (x: number) => void;
  slow: (ms: number) => void;
  steal: () => void;
  hop: () => void;
  prank: () => void;
};
interface Actor {
  placement: Placement;
  arms?: Phaser.GameObjects.Graphics;
  sprite: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
  brain: Brain;
  face: number;
  hp: number;
  y: number;
  vy: number;
  talked: boolean;
  state: State;
  bob: number;
}
interface Projectile {
  sprite: Phaser.GameObjects.Arc;
  from: Point;
  vx: number;
  vy: number;
  expires: number;
  owner: "player" | "enemy";
  weapon: Weapon;
}
export class ActorSystem {
  actors: Actor[] = [];
  private shots: Projectile[] = [];
  private flags = new Set<string>();
  private trust = new Map<CharacterId, number>();
  private prompt?: Actor;
  private debug: Phaser.GameObjects.Graphics;
  private stateAt = 0;
  private effects: Contact;
  private speaking?: string;
  private interacted = new Set<string>();
  private temper = new Map<string, import("./brain").Temper>();
  private unsubscribe: () => void;
  constructor(
    private scene: Phaser.Scene,
    private bus: Bus,
    private limits: { min: number; max: number },
    private blocked: (a: Point, b: Point) => boolean,
    private zones: Zone[],
    contact: Contact,
    private saveKey?: string,
  ) {
    this.effects = contact;
    if (saveKey) {
      const data = read<{
        flags: string[];
        trust: [CharacterId, number][];
        interacted: string[];
        temper: [string, import("./brain").Temper][];
      }>(saveKey, { flags: [], trust: [], interacted: [], temper: [] });
      this.flags = new Set(data.flags);
      this.trust = new Map(data.trust);
      this.interacted = new Set(data.interacted);
      this.temper = new Map(data.temper);
    }
    this.debug = scene.add.graphics().setDepth(30);
    this.unsubscribe = bus.on("speaker", (v) => {
      this.speaking = v;
    });
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  spawn(placement: Placement) {
    const c = roster[placement.id];
    const x = Phaser.Math.Clamp(placement.x, this.limits.min, this.limits.max);
    const y = c.motion === "float" ? floor - c.height * 0.29 : floor;
    const origin = { x, y: y - c.height * 0.4 };
    const useAtlas =
      animated.has(c.art) &&
      this.scene.textures.exists(c.art) &&
      this.scene.anims.exists(c.art + ":idle");
    const sprite = this.scene.add
      .sprite(x, y, useAtlas ? c.art : "actor-art:" + c.art)
      .setOrigin(0.5, useAtlas ? 184 / 192 : 1)
      .setDepth(5);
    sprite.setScale(c.height / (useAtlas ? 164 : sprite.height));
    if (placement.id === "clone") sprite.setTint(0x9d82f2).setAlpha(0.82);
    if (placement.id === "zombie") sprite.setTint(0x9ac08d);
    if (placement.id === "ghost")
      sprite.setScale(
        sprite.scale *
          (0.78 + 0.25 * (1 - (placement.attendance ?? 74.99) / 100)),
      );
    const label = this.scene.add
      .text(x, y - c.height - 9, c.name, {
        fontFamily: "monospace",
        fontSize: "11px",
        color: c.tuning.temper === "hostile" ? "#ffcfaa" : "#b6f6dc",
        stroke: "#1d1829",
        strokeThickness: 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(8);
    const brain = new Brain(origin, c.tuning);
    const savedTemper =
      this.temper.get(this.actorKey(placement)) ?? placement.temper;
    if (savedTemper) brain.allegiance(savedTemper, this.stateAt);
    this.actors.push({
      placement,
      sprite,
      label,
      brain,
      face: -1,
      hp: placement.health ?? (placement.boss ? 5 : 2),
      arms:
        placement.finalForm || placement.id === "deadline"
          ? this.scene.add.graphics().setDepth(4.9)
          : undefined,
      y,
      vy: 0,
      talked: this.interacted.has(this.actorKey(placement)),
      state: "idle",
      bob: 0,
    });
  }
  clear() {
    for (const { sprite, label, arms } of this.actors) {
      arms?.destroy();
      sprite.destroy();
      label.destroy();
    }
    for (const { sprite } of this.shots) sprite.destroy();
    this.actors = [];
    this.shots = [];
    this.prompt = undefined;
    this.debug.clear();
    this.bus.emit("npcDialogue", undefined);
    this.flags.clear();
    this.trust.clear();
    this.interacted.clear();
    this.temper.clear();
  }
  destroy() {
    this.unsubscribe();
    this.clear();
    this.debug.destroy();
  }
  get progress() {
    return { flags: [...this.flags], trust: Object.fromEntries(this.trust) };
  }

  interact(target: Point, at: number) {
    const candidates = this.actors
      .filter((a) => {
        const c = roster[a.placement.id];
        return (
          a.sprite.active &&
          c.conversation &&
          (!a.talked || !c.conversation.once) &&
          distance(this.center(a), target) < 105 &&
          a.brain.state !== "attack" &&
          a.brain.state !== "chase"
        );
      })
      .sort(
        (a, b) =>
          distance(this.center(a), target) - distance(this.center(b), target),
      );
    const actor = candidates[0];
    if (!actor) return false;
    const c = roster[actor.placement.id],
      dialogue = c.conversation!;
    actor.brain.cinematic(at, 3600);
    this.prompt = actor;
    if (dialogue.voice)
      this.bus.emit("voice", { id: dialogue.voice, priority: 5 });
    this.bus.emit("npcDialogue", {
      actor: c.name,
      text: dialogue.text,
      choices: dialogue.choices.map((choice) => choice.label),
    });
    return true;
  }

  choose(index: number) {
    const actor = this.prompt;
    this.prompt = undefined;
    if (!actor) return;
    const c = roster[actor.placement.id];
    const choice = c.conversation?.choices[index];
    if (choice) {
      this.commit(actor, choice);
      actor.talked = true;
    }
    this.bus.emit("npcDialogue", undefined);
  }

  private actorKey(placement: Placement) {
    return placement.id + ":" + placement.x;
  }
  private commit(actor: Actor, choice: Choice) {
    const id = actor.placement.id;
    if (choice.flag) this.flags.add(choice.flag);
    if (choice.trust)
      this.trust.set(id, (this.trust.get(id) ?? 0) + choice.trust);
    if (choice.temper) {
      actor.brain.allegiance(choice.temper, this.stateAt);
      this.temper.set(this.actorKey(actor.placement), choice.temper);
    }
    this.interacted.add(this.actorKey(actor.placement));
    if (this.saveKey)
      write(this.saveKey, {
        flags: [...this.flags],
        trust: [...this.trust],
        interacted: [...this.interacted],
        temper: [...this.temper],
      });
    if (choice.flag === "bro-prank") this.effects.prank();
    if (choice.flag === "bro-distraction") {
      for (const other of this.actors.filter(
        (other) =>
          other.brain.temper === "hostile" &&
          distance(this.center(other), this.center(actor)) < 340,
      ))
        other.brain.cinematic(this.stateAt, 2500);
    }
    if (choice.voice) this.bus.emit("voice", { id: choice.voice, priority: 5 });
    this.bus.emit("line", choice.reply);
  }

  attack(from: Point, face: number, weapon: Weapon, at: number) {
    const tuning = weapons[weapon];
    if (tuning.speed) {
      this.projectile(
        from,
        { x: from.x + face * tuning.reach, y: from.y - 9 },
        "player",
        weapon,
        at,
      );
      return;
    }
    for (const actor of this.actors) {
      const target = this.center(actor);
      if (
        actor.sprite.active &&
        actor.brain.temper === "hostile" &&
        Math.abs(target.x - from.x) < tuning.reach &&
        canStrike(
          from,
          target,
          tuning.reach + 12,
          !this.blocked(from, target),
        ) &&
        (target.x - from.x) * face >= -16
      )
        this.hit(actor, weapon, at, face);
    }
  }

  private center(a: Actor) {
    return { x: a.sprite.x, y: a.y - roster[a.placement.id].height * 0.4 };
  }

  private hit(a: Actor, weapon: Weapon, at: number, direction: number) {
    a.hp = hitPoints(a.hp);
    a.brain.stun(at, weapons[weapon].stun);
    a.sprite.x = Phaser.Math.Clamp(
      a.sprite.x + direction * 19,
      this.limits.min,
      this.limits.max,
    );
    const p = this.center(a);
    this.stars(p);
    this.bus.emit("audio", "hit");
    if (a.hp === 0) {
      a.arms?.destroy();
      if (a.placement.entityId)
        this.bus.emit("actorDefeated", a.placement.entityId);
      const index = this.actors.indexOf(a);
      if (index >= 0) this.actors.splice(index, 1);
      this.scene.tweens.add({
        targets: [a.sprite, a.label],
        y: "-=18",
        alpha: 0,
        duration: 360,
        onComplete: () => {
          a.sprite.destroy();
          a.label.destroy();
        },
      });
    }
  }

  private stars(p: Point) {
    for (let i = 0; i < 3; i++) {
      const star = this.scene.add
        .star(p.x, p.y, 5, 2, 5, i % 2 ? 0xf5a8dd : 0xffd094)
        .setDepth(12);
      this.scene.tweens.add({
        targets: star,
        x: p.x - 17 + i * 17,
        y: p.y - 26,
        alpha: 0,
        angle: 90,
        duration: 300,
        onComplete: () => star.destroy(),
      });
    }
  }

  private projectile(
    from: Point,
    to: Point,
    owner: Projectile["owner"],
    weapon: Weapon,
    at: number,
  ) {
    const config = weapons[weapon],
      angle = Math.atan2(to.y - from.y, to.x - from.x);
    const sprite = this.scene.add
      .circle(from.x, from.y, weapon === "chalk" ? 4 : 6, config.color)
      .setDepth(7);
    this.shots.push({
      sprite,
      from,
      vx: Math.cos(angle) * config.speed,
      vy: Math.sin(angle) * config.speed,
      owner,
      weapon,
      expires: at + config.reach / config.speed,
    });
    this.bus.emit("audio", "throw");
  }

  update(
    at: number,
    dt: number,
    target: Target,
    debug: boolean,
    visibility = false,
  ) {
    this.stateAt = at;
    this.debug.clear();
    const safe = this.zones.some(
      (zone) => zone.safe && insideZone(target, zone),
    );
    const sensed = {
      ...target,
      concealed:
        target.concealed ||
        (!!target.crouched &&
          this.zones.some((zone) => !zone.safe && insideZone(target, zone))),
    };
    for (const actor of this.actors) {
      actor.arms?.clear();
      if (!actor.sprite.active) continue;
      if (actor.arms && actor.placement.id === "deadline") {
        const arm = at / 310,
          x = actor.sprite.x,
          y = actor.y - 30;
        actor.arms
          .setDepth(6)
          .fillStyle(0x362742)
          .fillCircle(x, y, 22)
          .lineStyle(3, 0xffcb83)
          .strokeCircle(x, y, 21)
          .lineBetween(x, y, x + Math.sin(arm) * 15, y - Math.cos(arm) * 15)
          .lineBetween(x, y, x - 8, y + 3);
      } else if (actor.arms) {
        for (let j = 0; j < 4; j++) {
          const side = j % 2 ? 1 : -1,
            x = actor.sprite.x,
            y = actor.y - 51 + (j > 1 ? 12 : 0);
          const wristX = x + side * (45 + (j > 1 ? 12 : 0)),
            wristY = y - 17 + Math.sin(at / 240 + j) * 9;
          actor.arms.lineStyle(9, 0x563753).lineBetween(x, y, wristX, wristY);
          actor.arms
            .fillStyle(j === 2 ? 0xe38a93 : 0xf4d597)
            .fillRoundedRect(wristX - 8, wristY - 12, 16, 19, 3);
          actor.arms
            .lineStyle(2, 0x55435a)
            .lineBetween(wristX - 4, wristY - 7, wristX + 5, wristY - 7);
        }
      }
      const c = roster[actor.placement.id],
        self = this.center(actor);
      if (
        actor.placement.triggerX !== undefined &&
        target.x < actor.placement.triggerX &&
        !actor.sprite.getData("entered")
      ) {
        actor.sprite.setVisible(false);
        actor.label.setVisible(false);
        continue;
      }
      if (!actor.sprite.visible) {
        actor.sprite.setData("entered", true);
        actor.sprite.setVisible(true);
        actor.label.setVisible(true);
        actor.brain.cinematic(at, 440);
        this.stars(self);
      }
      const next = actor.brain.step({
        at,
        dt,
        self,
        target: sensed,
        face: actor.face,
        blocked: this.blocked,
        safe,
      });
      if (
        next.state !== actor.state &&
        ["alert", "attack", "cinematic"].includes(next.state)
      ) {
        this.bus.emit("audio", "detect");
        if (next.state === "attack") this.stars(self);
      }
      actor.state = next.state;
      if (next.teleport && !safe) {
        const x = Phaser.Math.Clamp(
          next.teleport.x,
          this.limits.min,
          this.limits.max,
        );
        if (
          Math.abs(x - target.x) > 65 &&
          !this.blocked({ x, y: self.y }, { x, y: self.y + 28 })
        ) {
          this.stars(self);
          actor.sprite.x = x;
          this.stars(this.center(actor));
        }
      }
      const dest = next.destination;
      if (dest) {
        const sign = Math.sign(dest.x - self.x);
        if (sign) actor.face = sign;
        const velocity = c.speed * (next.state === "chase" ? 1.55 : 1);
        const x = Phaser.Math.Clamp(
          self.x +
            Phaser.Math.Clamp(dest.x - self.x, -velocity * dt, velocity * dt),
          this.limits.min,
          this.limits.max,
        );
        const wall = this.blocked(self, { x: x + sign * 13, y: self.y });
        if (!wall || c.tuning.perception.phase) actor.sprite.x = x;
        else if (actor.placement.id === "pt" && actor.y >= floor - 1)
          actor.vy = -0.51;
      }
      if (c.motion === "float")
        actor.y = floor - c.height * 0.29 + Math.sin(at / 250) * 8;
      if (actor.vy || (actor.y < floor && c.motion === "ground")) {
        actor.vy += dt * 0.0019;
        actor.y = Math.min(floor, actor.y + actor.vy * dt);
        if (actor.y >= floor) actor.vy = 0;
      }
      if (c.motion === "mimic")
        actor.y = Phaser.Math.Clamp(target.y + 22, floor - 90, floor);
      if (next.strike) this.strike(actor, c.skill, self, target, at);
      this.visual(actor, at, dest !== undefined);
      if (debug || (visibility && actor.brain.temper === "hostile"))
        this.draw(actor, self, !debug);
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      const from = { x: shot.sprite.x, y: shot.sprite.y };
      const next = { x: from.x + shot.vx * dt, y: from.y + shot.vy * dt };
      let remove = at > shot.expires || this.blocked(from, next);
      if (!remove && shot.owner === "player") {
        const hit = this.actors.find(
          (a) =>
            a.sprite.active &&
            a.brain.temper === "hostile" &&
            distance(this.center(a), next) < 29,
        );
        if (hit) {
          this.hit(hit, shot.weapon, at, Math.sign(shot.vx));
          remove = true;
        }
      }
      if (
        !remove &&
        shot.owner === "enemy" &&
        !safe &&
        !sensed.concealed &&
        distance(sensed, next) < 23
      ) {
        this.effects.damage(shot.from.x);
        remove = true;
      }
      if (remove) {
        shot.sprite.destroy();
        this.shots.splice(i, 1);
      } else shot.sprite.setPosition(next.x, next.y);
    }
    if (debug)
      for (const actor of this.actors) {
        const trigger = actor.placement.triggerX;
        if (trigger !== undefined)
          this.debug
            .lineStyle(1, 0xffc581, 0.75)
            .lineBetween(trigger, 80, trigger, floor);
      }
    if (debug)
      for (const z of this.zones) {
        this.debug
          .lineStyle(1, z.safe ? 0x85e7be : 0xb894ff, 0.85)
          .strokeRect(z.x - z.width / 2, z.y - z.height / 2, z.width, z.height);
      }
  }

  private strike(
    actor: Actor,
    skill: string,
    from: Point,
    target: Point,
    at: number,
  ) {
    if (skill === "chalk") {
      this.projectile(from, target, "enemy", "chalk", at);
      return;
    }
    if (skill === "steal") {
      this.effects.steal();
      this.stars(from);
      return;
    }
    if (skill === "slow") {
      this.effects.slow(2500);
      return;
    }
    if (skill === "bell") {
      this.effects.slow(1450);
      this.effects.hop();
    }
    if (skill === "whistle") this.effects.hop();
    this.effects.damage(actor.sprite.x);
  }

  private visual(a: Actor, at: number, moving: boolean) {
    const c = roster[a.placement.id],
      s = a.sprite;
    const speaking = this.speaking === a.placement.id;
    a.bob = moving
      ? Math.abs(Math.sin(at * 0.02)) * 3
      : Math.sin(at * 0.006) * 1.4;
    s.setY(a.y - a.bob).setFlipX(a.face > 0 && c.art !== "backbencher");
    const animation: Pose = speaking
      ? "speak"
      : a.state === "stunned"
        ? "hurt"
        : a.state === "chase"
          ? "run"
          : moving
            ? "walk"
            : "idle";
    if (this.scene.anims.exists(s.texture.key + ":" + animation))
      pose(s, animation);
    else
      s.setAngle(
        a.state === "stunned"
          ? -14
          : a.state === "attack"
            ? 8
            : moving
              ? Math.sin(at / 90) * 5
              : Math.sin(at / 600) * 1.8,
      );
    s.setAlpha(
      a.state === "cinematic" ? 0.7 : a.placement.id === "clone" ? 0.75 : 1,
    );
    const thought =
      a.state === "attack" || a.state === "alert"
        ? "!"
        : a.state === "search" || a.state === "investigate"
          ? "?"
          : a.state === "friendly"
            ? "♥"
            : "";
    a.label
      .setText(roster[a.placement.id].name + (thought ? "  " + thought : ""))
      .setPosition(s.x, a.y - c.height - 9);
  }

  private draw(actor: Actor, p: Point, coneOnly = false) {
    const c = roster[actor.placement.id],
      color = actor.brain.temper === "hostile" ? 0xff9a8a : 0x9be3b9;
    const angle = actor.face > 0 ? 0 : Math.PI,
      half = c.tuning.perception.cone / 2;
    if (!coneOnly)
      this.debug
        .lineStyle(1, color, 0.7)
        .strokeCircle(p.x, p.y, c.tuning.perception.hearing);
    this.debug
      .fillStyle(color, actor.state === "suspicious" ? 0.25 : 0.13)
      .beginPath()
      .moveTo(p.x, p.y)
      .arc(
        p.x,
        p.y,
        c.tuning.perception.sight,
        angle - half,
        angle + half,
        false,
      )
      .closePath()
      .fillPath();
    if (coneOnly) return;
    this.debug
      .lineStyle(1, 0xffdead, 0.8)
      .strokeRect(p.x - 20, p.y - 25, 40, 50);
    this.debug
      .lineStyle(1, 0xeaa6fd, 0.7)
      .lineBetween(
        actor.brain.origin.x - c.tuning.patrol,
        actor.y - 5,
        actor.brain.origin.x + c.tuning.patrol,
        actor.y - 5,
      );
    if (actor.brain.lastKnown)
      this.debug.lineBetween(
        p.x,
        p.y,
        actor.brain.lastKnown.x,
        actor.brain.lastKnown.y,
      );
    this.debug
      .fillStyle(color, 0.9)
      .fillRect(p.x - 20, p.y - 38, 40 * actor.brain.suspicion, 3);
    actor.label.setText(
      c.name +
        " · " +
        actor.brain.state +
        (actor.placement.boss ? " · " + actor.hp + " HP" : ""),
    );
  }
}
