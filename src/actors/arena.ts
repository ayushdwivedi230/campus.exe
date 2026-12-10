import { loadWardrobe } from "../game/wardrobe";
import Phaser from "phaser";
import { type Bus } from "../core/model";
import type { Input } from "../core/input";
import { backdrop, camera, createProp, label } from "../game/world";
import { animateCharacters, loadCharacterArt } from "../game/characters";
import { Player } from "../game/player";
import { floor } from "../levels/campaign";
import { ActorSystem, preloadRoster } from "./characters";
import { roster, type CharacterId } from "./roster";
import { playerNoise, type Weapon } from "./combat";
import { insideZone, type Point } from "./brain";

const width = 2400;
const arenaArt = {
  audio: { checkpoints: ["save-bro"] },
  boss: { kind: "bell" },
  enemies: [{ kind: "ghost" }, { kind: "paper" }, { kind: "samosa" }],
} as import("../core/model").Level;
const zones = [
  { x: 140, y: 311, width: 175, height: 90, safe: true },
  { x: 641, y: 310, width: 95, height: 62 },
];
export class Arena extends Phaser.Scene {
  private player!: Player;
  private actors!: ActorSystem;
  private shade!: Phaser.GameObjects.Rectangle;
  private t = 0;
  private life = 3;
  private coins = 3;
  private slowUntil = 0;
  private invisibleUntil = 0;
  private lastAttack = -Infinity;
  private lastUi = -Infinity;
  private dialogueOpen = false;
  private debug = true;
  private weapon: Weapon = "backpack";
  constructor(
    private bus: Bus,
    private controls: Input,
  ) {
    super("actor-arena");
  }
  preload() {
    this.load.image("campus", "./art/campus.png");
    loadCharacterArt(this, arenaArt);
    loadWardrobe(this);
    preloadRoster(this, Object.keys(roster) as CharacterId[]);
  }
  create() {
    backdrop(this, width, "campus");
    animateCharacters(this, arenaArt);
    this.player = new Player(this, 135, 293, this.controls, this.bus);
    camera(this, this.player.sprite, width);
    const desk = createProp(this, {
      kind: "desk",
      x: 640,
      y: 320,
      width: 86,
      height: 42,
    });
    desk.image.setSensor(true);
    createProp(this, { kind: "wall", x: 1030, y: 306, width: 29, height: 70 });
    createProp(this, { kind: "box", x: 1480, y: 320, width: 40, height: 40 });
    createProp(this, {
      kind: "bounce",
      x: 1740,
      y: 331,
      width: 72,
      height: 20,
    });
    label(this, 140, 260, "SAFE / SPAWN", "#a7ecc9");
    label(this, 640, 222, "DESK / CROUCH + INTERACT", "#edcc96");
    this.shade = this.add
      .rectangle(641, 310, 95, 62, 0x8d60d4, 0.15)
      .setDepth(1);
    const blocked = (a: Point, b: Point) => {
      if (a.x === b.x && a.y === b.y) return false;
      const body = this.player.body;
      const solids = this.matter.world
        .getAllBodies()
        .filter(
          (item) => item !== body && !item.isSensor && item.label !== "ground",
        );
      return this.matter.intersectRay(a.x, a.y, b.x, b.y, 1, solids).length > 0;
    };
    this.actors = new ActorSystem(
      this,
      this.bus,
      { min: 95, max: width - 90 },
      blocked,
      zones,
      {
        damage: (x) => {
          if (!this.player.hit(this.t, x)) return;
          this.bus.emit("audio", "hit");
          if (--this.life <= 0) {
            this.life = 3;
            this.coins = 3;
            this.player.react("defeat");
            this.player.sprite.setPosition(135, 292).setVelocity(0);
          }
        },
        slow: (ms) => {
          this.slowUntil = this.t + ms;
          this.bus.emit("line", "Procrastination slows your movement.");
        },
        steal: () => {
          if (this.coins) {
            this.coins--;
            this.bus.emit("line", "The Samosa Goblin stole a test token.");
          }
        },
        hop: () => this.player.sprite.setVelocityY(-7),
        prank: () => {
          const box = createProp(this, {
            kind: "falling",
            x: this.player.sprite.x + 70,
            y: 95,
            width: 54,
            height: 38,
          });
          box.image.setStatic(false);
          this.bus.emit("audio", "impact");
        },
      },
    );
    this.actors.spawn({ id: "ghost", x: 420, triggerX: 235 });
    const off = [
      this.bus.on("arenaSpawn", (placement) => this.actors.spawn(placement)),
      this.bus.on("arenaClear", () => this.actors.clear()),
      this.bus.on("arenaDebug", (on) => {
        this.debug = on;
      }),
      this.bus.on("arenaWeapon", (weapon) => {
        this.weapon = weapon;
      }),
      this.bus.on("npcDialogue", (prompt) => {
        this.dialogueOpen = !!prompt;
        this.controls.clear();
      }),
      this.bus.on("npcChoose", (index) => this.actors.choose(index)),
      this.bus.on("speaker", (role) => {
        this.player.talking = role === "backbencher";
      }),
    ];
    this.events.once("shutdown", () =>
      off.forEach((unsubscribe) => unsubscribe()),
    );
    this.bus.emit("ready", true);
  }

  update(_time: number, delta: number) {
    const dt = Math.min(40, delta),
      t = (this.t += dt),
      p = this.player,
      s = p.sprite,
      i = this.controls;
    if (this.dialogueOpen) return;
    p.update(t, dt, t < this.slowUntil);
    if (i.take("interact")) {
      if (p.hidden || (Math.abs(s.x - 641) < 57 && p.low)) {
        p.hidden = !p.hidden;
        s.setVelocity(0);
        this.shade.setAlpha(p.hidden ? 0.4 : 0.15);
        this.bus.emit("audio", "hide");
        this.bus.emit(
          "line",
          p.hidden ? "Hidden under the desk." : "Back in the arena.",
        );
      } else this.actors.interact(s, t);
    }
    if (i.take("power") && t >= this.invisibleUntil) {
      this.invisibleUntil = t + 2900;
      this.bus.emit("audio", "power");
    }
    if (i.take("attack") && !p.hidden && t - this.lastAttack > 315) {
      this.lastAttack = t;
      p.perform("throw", t, 210);
      this.actors.attack(s, p.face, this.weapon, t);
      this.bus.emit("audio", "throw");
    }
    const invisible = t < this.invisibleUntil;
    const underDesk = p.low && insideZone(s, zones[1]);
    if (invisible) p.art.setAlpha(0.3);
    else if (underDesk && !p.hidden) p.art.setAlpha(0.55);
    this.actors.update(
      t,
      dt,
      {
        x: s.x,
        y: s.y,
        concealed: p.hidden || invisible,
        crouched: p.low,
        noise: playerNoise(
          p.body.velocity.x,
          Math.abs(p.body.velocity.y) > 1.4,
          p.low,
          t - this.lastAttack < 230,
        ),
      },
      this.debug,
    );
    if (t - this.lastUi > 110) {
      this.lastUi = t;
      this.bus.emit("arenaHud", {
        vitals: this.life,
        tokens: this.coins,
        hidden: p.hidden || invisible || underDesk,
        actors: this.actors.actors.length,
        ...this.actors.progress,
      });
    }
  }
}
