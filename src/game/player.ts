import { styledRig } from "./wardrobe";
import { pose, releaseRig, type Pose } from "./characters";
import Phaser from "phaser";
import { Input, approach, canJump } from "../core/services";
import type { Bus } from "../core/model";
export class Player {
  sprite: Phaser.Physics.Matter.Sprite;
  art: Phaser.GameObjects.Sprite;
  talking = false;
  private acting?: { pose: Pose; until: number };
  alarmed = false;

  perform(poseName: Pose, t: number, duration: number) {
    this.acting = { pose: poseName, until: t + duration };
  }

  landUntil = 0;
  private artAlpha = 1;
  private skinSettings?: typeof this.input.settings.appearance;
  face = 1;
  ground = -Infinity;
  press = -Infinity;
  jumpStarted = -Infinity;
  cutJump = true;
  dashAt = -Infinity;
  slideAt = -Infinity;
  stun = 0;
  immune = 0;
  hidden = false;
  staminaEnabled = false;
  stamina = 100;
  low = false;
  private groundedBefore = false;
  private nextStep = 0;
  constructor(
    readonly scene: Phaser.Scene,
    x: number,
    y: number,
    readonly input: Input,
    readonly bus: Bus,
  ) {
    this.sprite = scene.matter.add
      .sprite(x, y, "backbencher")
      .setVisible(false)
      .setRectangle(25, 53, { chamfer: { radius: 4 } })
      .setFixedRotation()
      .setFriction(0)
      .setFrictionAir(0.012)
      .setDepth(5);
    this.art = scene.add
      .sprite(x, y, "backbencher")
      .setScale(0.47)
      .setOrigin(0.43, 184 / 192)
      .setDepth(5);
    pose(this.art, "idle");
    this.refreshAppearance();
  }
  get body() {
    return this.sprite.body as MatterJS.BodyType;
  }
  probe(x: number, y: number, w: number, h: number) {
    return this.scene.matter.intersectRect(x, y, w, h).some((b) => {
      const a = b as MatterJS.BodyType;
      return a.id !== this.body.id && !a.isSensor;
    });
  }
  update(t: number, dt: number, slowed: boolean) {
    const p = this.sprite,
      i = this.input,
      b = this.body;
    const foot = p.y + (this.low ? 16 : 26.5);
    const grounded =
      b.velocity.y >= -0.5 && this.probe(p.x - 9, foot - 2, 18, 8);
    if (grounded && !this.groundedBefore && b.velocity.y > 2) {
      this.bus.emit("audio", "land");
      this.landUntil = t + 125;
    }
    this.groundedBefore = grounded;
    if (grounded) this.ground = t;
    if (i.take("jump")) this.press = t;
    if (this.hidden || t < this.stun) {
      this.draw(t, grounded);
      return;
    }
    const dir = Number(i.active("right")) - Number(i.active("left"));
    if (dir) this.face = dir;
    const crouch = i.active("down");
    if (crouch && !this.low && grounded) {
      if (Math.abs(b.velocity.x) > 4) this.slideAt = t;
      this.low = true;
      this.bus.emit("audio", t === this.slideAt ? "slide" : "crouch");
      const { x, y } = p;
      p.setRectangle(25, 32)
        .setFixedRotation()
        .setFriction(0)
        .setFrictionAir(0.012)
        .setPosition(x, y + 10);
    }
    if (!crouch && this.low && !this.probe(p.x - 11, p.y - 36, 22, 18)) {
      this.low = false;
      const { x, y } = p;
      p.setRectangle(25, 53)
        .setFixedRotation()
        .setFriction(0)
        .setFrictionAir(0.012)
        .setPosition(x, y - 10);
    }
    if (i.take("dash") && t - this.dashAt > 1200) this.dashAt = t;
    const sliding = this.low && t - this.slideAt < 340;
    const sprint =
      i.active("sprint") && (!this.staminaEnabled || this.stamina > 0);
    if (this.staminaEnabled) {
      this.stamina = Math.max(
        0,
        Math.min(
          100,
          this.stamina +
            dt *
              (sprint && dir && !this.low
                ? -0.041
                : i.active("sprint") && dir
                  ? 0
                  : 0.032),
        ),
      );
    }
    const speed = (this.low ? 1.8 : sprint ? 9.6 : 4.8) * (slowed ? 0.63 : 1);
    const vx =
      t - this.dashAt < 140
        ? this.face * 12
        : sliding
          ? this.face * 7
          : approach(
              this.body.velocity.x,
              dir * speed,
              dt * (dir ? 0.058 : 0.067),
            );
    p.setVelocityX(vx);
    if (grounded && Math.abs(vx) > 0.9 && t >= this.nextStep) {
      const underneath = this.scene.matter
        .intersectRect(p.x - 7, foot - 2, 14, 7)
        .map((body) => body as MatterJS.BodyType)
        .find(
          (body) =>
            body.id !== this.body.id && body.label?.startsWith("surface:"),
        );
      const surface =
        underneath?.label === "surface:wood"
          ? "wood"
          : underneath?.label === "surface:glitch"
            ? "glitch"
            : undefined;
      this.bus.emit("audio", { cue: "step", surface });
      this.nextStep = t + Math.max(135, 380 - Math.abs(vx) * 25);
    }
    if (canJump(t, this.ground, this.press)) {
      p.setVelocityY(-12.3);
      this.jumpStarted = t;
      this.cutJump = false;
      this.press = this.ground = -Infinity;
      this.bus.emit("audio", "jump");
    }
    if (!this.cutJump && !i.active("jump") && t - this.jumpStarted > 95) {
      if (this.body.velocity.y < -5.5) p.setVelocityY(-5.5);
      this.cutJump = true;
    }
    if (
      !grounded &&
      dir &&
      this.body.velocity.y > 2 &&
      this.probe(p.x + dir * 14 - 1, p.y - 10, 3, 20)
    )
      p.setVelocityY(2);
    this.draw(t, grounded);
  }

  private draw(t: number, grounded: boolean) {
    this.refreshAppearance();
    const sprite = this.sprite;
    const running = this.input.active("sprint") || t - this.dashAt < 140;
    const reduced = this.input.settings.reduced;
    const stretch = reduced
      ? 0
      : grounded && t < this.landUntil
        ? -0.12
        : !grounded
          ? Math.min(0.11, Math.abs(this.body.velocity.y) * 0.008)
          : 0;
    this.art.setScale(0.47 * (1 - stretch * 0.62), 0.47 * (1 + stretch));
    this.art
      .setPosition(sprite.x, sprite.y + (this.low ? 16 : 26.5))
      .setFlipX(this.face < 0)
      .setOrigin(this.face < 0 ? 0.57 : 0.43, 184 / 192)
      .setAlpha(
        this.hidden
          ? 0.24
          : t < this.immune && !reduced && Math.floor(t / 100) % 2
            ? 0.52
            : this.artAlpha,
      );
    pose(
      this.art,
      t < this.stun
        ? "hurt"
        : this.acting && t < this.acting.until
          ? this.acting.pose
          : this.hidden
            ? "hidden"
            : this.low && t - this.slideAt < 340
              ? "slide"
              : this.low
                ? "crouch"
                : !grounded
                  ? this.body.velocity.y < 0
                    ? "jump"
                    : "fall"
                  : t < this.landUntil
                    ? "land"
                    : Math.abs(this.body.velocity.x) > 0.6
                      ? running
                        ? this.alarmed
                          ? "panic"
                          : "run"
                        : this.alarmed
                          ? "awkward"
                          : "walk"
                      : this.talking
                        ? "speak"
                        : "idle",
    );
  }

  private refreshAppearance() {
    const appearance = this.input.settings.appearance;
    if (this.skinSettings === appearance) return;
    const key = styledRig(this.scene, appearance);
    const previous = this.art.texture.key;
    if (previous !== key) {
      this.art.anims.stop();
      this.art.setTexture(key, 0);
      releaseRig(this.scene, previous);
    }
    this.skinSettings = appearance;
  }

  react(kind: "defeat" | "victory") {
    if (this.input.settings.reduced) return;
    if (kind === "victory") {
      pose(this.art, "victory");
      return;
    }
    const fallen = this.scene.add
      .sprite(this.art.x, this.art.y, this.art.texture.key, 21)
      .setScale(0.47)
      .setOrigin(0.43, 184 / 192)
      .setDepth(5);
    this.artAlpha = 0;
    this.scene.tweens.add({
      targets: fallen,
      alpha: 0,
      y: fallen.y + 12,
      duration: 360,
      onComplete: () => fallen.destroy(),
    });
    this.scene.time.delayedCall(230, () => {
      this.artAlpha = 1;
    });
  }

  hit(t: number, from: number) {
    if (t < this.immune || this.hidden) return false;
    this.stun = t + 260;
    this.immune = t + 1450;
    this.sprite.setVelocity(this.sprite.x < from ? -6 : 6, -5);
    return true;
  }
}
