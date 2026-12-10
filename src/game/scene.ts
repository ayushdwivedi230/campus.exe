import { schoolScenery } from "../content/school-scenery";
import { WorldScript } from "../content/world-script";
import { ActorSystem, preloadRoster } from "../actors/characters";
import { playerNoise } from "../actors/combat";
import { loadWardrobe } from "./wardrobe";
import { animateCharacters, loadCharacterArt, pose } from "./characters";
import { Cinematics } from "./cinematics";
import { chapterTexture } from "../content/school-scenery";
import { recordClear, recordDeath } from "../ui/field-records";
import { ComedyDirector } from "../content/comedy/runtime";
import { EventDirector } from "./director";
import { updateHazards } from "./hazards";
import { ArchiveLock } from "./puzzle";
import Phaser from "phaser";
import { advanceEnemy } from "./enemies";
import { playEvent, profile, cosmetics } from "../live/profile";
import { acceptVotes, updateSessionStats } from "../live/audience";
import { finishSplit } from "../live/runs";
import {
  levels,
  floor,
  daily,
  preview,
  runMode,
  timedAttempt,
  timedCategory,
  levelIds,
} from "../levels/campaign";
import { Bus, initial } from "../core/model";
import { campaign, Input } from "../core/services";
import { Player } from "./player";
import { backdrop, camera, createProp, label, slip, spawnEnemy } from "./world";
export class CampusScene extends Phaser.Scene {
  script?: WorldScript;
  cinematics?: Cinematics;
  private fieldArt?: Phaser.GameObjects.TileSprite;
  private resumeSeconds = 0;
  private costume?: Phaser.GameObjects.Graphics;
  private cosmeticFlags: Record<string, string> = {};
  lock?: ArchiveLock;
  player!: Player;
  state = initial();
  level = levels[0];
  claimed = new Set<number>();
  props: ReturnType<typeof createProp>[] = [];
  foes: ReturnType<typeof spawnEnemy>[] = [];
  items: Phaser.GameObjects.Graphics[] = [];
  tag!: Phaser.GameObjects.Text;
  held?: ReturnType<typeof createProp>;
  thrown?: ReturnType<typeof createProp>;
  lastAttack = -1000;
  glitchUntil = 0;
  nextRing = 0;
  reacted = new Set<string>();
  idleSince = 0;
  warnedIdle = false;
  director!: EventDirector;
  comedy?: ComedyDirector;
  lastHud = 0;
  aliveTime = 0;
  ended = false;
  speaker?: string;
  actors?: ActorSystem;
  inConversation = false;
  deskHide = false;
  concealUntil = 0;
  bro?: Phaser.GameObjects.Sprite;
  constructor(
    readonly bus: Bus,
    readonly controls: Input,
  ) {
    super("campus");
  }
  preload() {
    const level = levels[campaign.load().level];
    if (!this.textures.exists(level.backdrop))
      this.load.image(level.backdrop, "./art/" + level.backdrop + ".png");
    const texture = chapterTexture(level.document);
    if (!this.textures.exists(texture))
      this.load.image(texture, "./art/" + texture + ".webp");
    if (
      level.document?.mechanics.includes("entrance") &&
      !this.textures.exists("field-life")
    )
      this.load.image("field-life", "./art/field-life.webp");
    loadCharacterArt(this, level);
    loadWardrobe(this);
    preloadRoster(this, level.npcs?.map((n) => n.id) ?? []);
  }
  create() {
    const save = campaign.load();
    this.script = undefined;
    this.matter.world.setGravity(0, 1.1);
    this.resumeSeconds = save.elapsed ?? 0;
    this.state = initial(save.level);
    this.state.deaths = save.deaths ?? 0;
    this.state.attendance =
      save.attendance ?? levels[save.level].document?.attendance?.initial;
    this.level = levels[save.level];
    this.claimed = new Set(save.claimed);
    this.state.checkpoint = save.checkpoint;
    this.state.collected = this.claimed.size;
    this.ended = false;
    this.comedy = undefined;
    this.director = new EventDirector(this.level.triggers, this.bus);
    this.aliveTime = 0;
    this.inConversation = false;
    this.deskHide = false;
    this.concealUntil = 0;
    this.nextRing = 0;
    this.reacted.clear();
    this.idleSince = 0;
    this.warnedIdle = false;
    this.bus.emit("chapter", save.level);
    this.glitchUntil = 0;
    this.lastAttack = -1000;
    this.held = this.thrown = undefined;
    const l = this.level;
    backdrop(this, l.width, l.backdrop, l.document?.height);
    this.registry.set(
      "reduceFlashes",
      () =>
        this.controls.settings.reduceFlashes || this.controls.settings.reduced,
    );
    if (l.document) schoolScenery(this, l.document);
    const field = chapterTexture(l.document);
    if (this.textures.exists(field)) {
      const image = this.textures.get(field).getSourceImage();
      const scale = 341 / image.height;
      this.fieldArt = this.add
        .tileSprite(0, 0, l.width, 341, field)
        .setOrigin(0)
        .setTileScale(scale, scale)
        .setAlpha(0.94)
        .setDepth(-3.2);
      this.fieldArt.setScrollFactor(
        this.controls.settings.graphics === "standard" ? 0.79 : 1,
        1,
      );
    }
    if (
      l.document?.mechanics.includes("entrance") &&
      this.textures.exists("field-life")
    ) {
      const bedroomScale =
        341 / this.textures.get("field-life").getSourceImage().height;
      this.add
        .tileSprite(0, 0, 385, 341, "field-life")
        .setOrigin(0)
        .setTileScale(bedroomScale, bedroomScale)
        .setDepth(-3.1);
    }
    animateCharacters(this, l);
    this.lock =
      l.puzzle && !save.checkpoint
        ? new ArchiveLock(this, l.puzzle, this.bus)
        : undefined;
    this.props = l.props.map((p) => createProp(this, { ...p }));
    this.props.push(
      createProp(this, {
        kind: "door",
        x: l.exit.x,
        y: l.exit.y,
        width: l.document?.entities.find((e) => e.kind === "exit")?.width ?? 51,
        height:
          l.document?.entities.find((e) => e.kind === "exit")?.height ?? 84,
      }),
    );
    this.foes = [...l.enemies, ...(l.boss ? [l.boss] : [])].map((e) =>
      spawnEnemy(this, { ...e }),
    );
    this.items = l.items.map((p, n) =>
      slip(this, p.x, p.y).setVisible(!this.claimed.has(n)),
    );
    this.player = new Player(
      this,
      save.checkpoint
        ? (l.document?.entities.find((e) => e.id === save.checkpointId)?.x ??
          l.checkpoint.x)
        : (l.document?.entities.find((e) => e.kind === "spawn")?.x ?? 130),
      save.checkpoint
        ? (l.document?.entities.find(
            (e) => e.kind === "checkpoint" && e.id === save.checkpointId,
          )?.y ?? 300)
        : (l.document?.entities.find((e) => e.kind === "spawn")?.y ?? 300),
      this.controls,
      this.bus,
    );
    this.actors = l.npcs?.length
      ? new ActorSystem(
          this,
          this.bus,
          { min: 50, max: l.width - 50 },
          (a, b) => {
            const solids = this.matter.world
              .getAllBodies()
              .filter(
                (body) =>
                  body !== this.player.body &&
                  !body.isSensor &&
                  body.label !== "ground",
              );
            return (
              this.matter.intersectRay(a.x, a.y, b.x, b.y, 1, solids).length > 0
            );
          },
          [{ x: l.checkpoint.x, y: 307, width: 140, height: 75, safe: true }],
          {
            damage: (x) => this.hit(x),
            slow: (ms) => {
              this.glitchUntil = this.aliveTime + ms;
            },
            steal: () => this.bus.emit("line", "Check your pockets."),
            hop: () => this.player.sprite.setVelocityY(-7),
            prank: () => {
              const box = createProp(this, {
                kind: "falling",
                x: this.player.sprite.x + 90,
                y: 130,
                width: 50,
                height: 36,
              });
              box.image.setStatic(false);
            },
          },
          l.document?.id.startsWith("new-") ||
          new URLSearchParams(location.search).has("playtest")
            ? undefined
            : "actors.chapter." +
              (l.document?.legacy ? save.level : l.document?.id),
        )
      : undefined;
    l.npcs?.forEach((n) => this.actors?.spawn(n));
    const stopConversation = this.bus.on("npcDialogue", (value) => {
      this.inConversation = !!value;
      this.controls.clear();
    });
    const stopChoice = this.bus.on("npcChoose", (index) => {
      if (this.script?.choose(index)) return;
      this.actors?.choose(index);
      this.script?.logic.signal("choice", "choice-" + index);
      this.script?.logic.match("dialogue", "choice-" + index);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopConversation();
      stopChoice();
    });
    label(this, l.exit.x, l.exit.y - 64, "EXIT  [E]", "#ffe095");
    for (const cp of l.document?.entities.filter(
      (e) => e.kind === "checkpoint",
    ) ?? [l.checkpoint])
      label(this, cp.x, cp.y + 15, "⚑  SAVE");
    this.tag = label(this, 0, 0, "P1", "#9ff3ce");
    camera(this, this.player.sprite, l.width);
    this.bro =
      this.textures.exists("bro-exe") &&
      (l.audio?.checkpoints.includes("save-bro") || l.audio?.deskBanter)
        ? this.add
            .sprite(0, 0, "bro-exe")
            .setScale(0.45)
            .setOrigin(0.53, 184 / 192)
            .setDepth(4.6)
            .setVisible(false)
        : undefined;
    const stopSpeech = this.bus.on("speaker", (role) => {
      this.player.talking = role === "backbencher";
      if (this.bro) {
        if (role === "bro") {
          this.bro
            .setPosition(this.player.sprite.x - 58, floor)
            .setVisible(true);
          pose(this.bro, "speak");
        } else if (this.speaker === "bro") {
          const cameo = this.bro;
          pose(cameo, "victory");
          this.time.delayedCall(420, () => {
            if (this.speaker !== "bro") cameo.setVisible(false);
          });
        }
      }
      this.speaker = role;
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopSpeech);
    this.events.once(
      Phaser.Scenes.Events.SHUTDOWN,
      this.bus.on("actorDefeated", (id) => {
        this.script?.logic.signal("defeat", id);
        this.script?.logic.match("boss", id);
      }),
    );
    const stopScare = this.bus.on("scare", () =>
      this.player.perform("scared", this.aliveTime, 330),
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopScare);
    if (l.document) {
      this.script = new WorldScript(
        this,
        l.document,
        save.script,
        save.checkpointId,
      );
      if (l.document.legacy && !save.script)
        this.script.logic.advance("main", this.claimed.size);
      const c = l.document.camera;
      this.cameras.main.setBounds(c.x, c.y, c.width, c.height);
    }
    this.cinematics = new Cinematics(this);
    const stopShots = this.bus.on("cinematicCommand", (command) =>
      command === "skip" ? this.cinematics?.skip() : this.cinematics?.replay(),
    );
    this.events.once("shutdown", () => {
      stopShots();
      this.bus.emit("cinematic", false);
    });
    this.comedy = new ComedyDirector(this, l.document?.seed ?? 72451);
    const stopVotes =
      !preview && (runMode === "story" || runMode === "new")
        ? acceptVotes((action) => this.comedy?.request(action))
        : () => {};
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopVotes);
    const equipped = profile().equipped;
    this.cosmeticFlags = equipped;
    this.costume =
      equipped.glasses || equipped.cap || equipped.accessory
        ? this.add.graphics().setDepth(20)
        : undefined;
    if (equipped.outfit)
      this.player.art.setTint(
        equipped.outfit === "ghost-sheet" ? 0x9df7eb : 0xffc780,
      );
    const emote = cosmetics.find((c) => c.id === equipped.emote);
    if (emote && this.input.keyboard) {
      const show = () => {
        if (this.ended || this.player.hidden) return;
        const mark = this.add
          .text(this.player.sprite.x, this.player.sprite.y - 60, emote.icon, {
            fontSize: "24px",
          })
          .setDepth(22);
        this.tweens.add({
          targets: mark,
          y: mark.y - 28,
          alpha: 0,
          duration: 600,
          onComplete: () => mark.destroy(),
        });
      };
      this.input.keyboard.on("keydown-G", show);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        this.input.keyboard?.off("keydown-G", show),
      );
    }
    const comedyResponses = this.bus.on("comedyRespond", () =>
      this.comedy?.respond(),
    );
    const comedyProtection = [
      this.bus.on("voice", () => this.comedy?.protect()),
      this.bus.on("scare", () => this.comedy?.protect(9000)),
      this.bus.on("npcDialogue", () => this.comedy?.protect(10000)),
    ];
    this.events.once("shutdown", () => {
      comedyResponses();
      comedyProtection.forEach((stop) => stop());
      this.comedy?.clear();
    });
    this.speaker = undefined;
    this.bus.emit("hud", { ...this.state });
    this.bus.emit("ready", true);
    if (save.complete) {
      this.ended = true;
      this.bus.emit("finish", this.state.level);
    }
  }
  save() {
    campaign.save({
      version: 1,
      level: this.state.level,
      checkpoint: this.state.checkpoint,
      claimed: [...this.claimed],
      script: this.script?.logic.snapshot(),
      elapsed: this.resumeSeconds + this.aliveTime / 1000,
      deaths: this.state.deaths ?? 0,
      attendance: this.state.attendance,
      checkpointId:
        this.script?.checkpoint?.id ??
        (this.state.checkpoint ? this.level.checkpoint.id : undefined),
      complete: false,
    });
  }
  claim(id: number) {
    if (this.claimed.has(id)) return;
    this.claimed.add(id);
    this.state.collected = this.claimed.size;
    const item = this.level.document?.entities.filter((e) => e.kind === "item")[
      id
    ];
    if (item) {
      this.script?.logic.signal("collect", item.id);
      this.script?.logic.match("collect", item.id);
      this.script?.logic.match("retrieve", item.id);
    } else if (this.level.document?.legacy) this.script?.logic.advance("main");
    this.bus.emit("audio", "collect");
    this.save();
  }
  respawn() {
    this.state.deaths = (this.state.deaths ?? 0) + 1;
    if (this.level.document) {
      recordDeath(this.level.document.id);
      playEvent({ kind: "death", level: this.level.document.id });
      if (this.controls.settings.hud === "streamer")
        updateSessionStats({ deaths: 1 });
      if (this.controls.settings.hud === "streamer")
        this.bus.emit(
          "line",
          "Detention replay #" +
            this.state.deaths +
            ". The floor files another complaint.",
        );
    }
    this.comedy?.clear();
    this.comedy?.failed();

    this.bus.emit("audio", "respawn");
    if (runMode === "daily" || runMode === "speedrun") this.save();
    if (this.state.level === 0 && !this.reacted.has("tutorial-casualty")) {
      this.reacted.add("tutorial-casualty");
      this.bus.emit("audio", "achievement");
      this.bus.emit("voice", { id: "achievement-casualty", priority: 4 });
    }
    this.player.react("defeat");
    this.state.health = 3;
    this.player.stamina = 100;
    this.script?.attendance?.mistake(this.aliveTime);
    this.state.battery = 100;
    this.player.sprite
      .setPosition(
        this.state.checkpoint
          ? (this.script?.checkpoint?.x ?? this.level.checkpoint.x)
          : (this.level.document?.entities.find((e) => e.kind === "spawn")?.x ??
              130),
        this.state.checkpoint
          ? (this.script?.checkpoint?.y ?? 290)
          : (this.level.document?.entities.find((e) => e.kind === "spawn")?.y ??
              290),
      )
      .setVelocity(0);
    this.player.hidden = false;
    this.deskHide = false;
    this.player.immune = this.aliveTime + 1500;
    this.bus.emit(
      "line",
      this.level.document?.mechanics.includes("school-story")
        ? "The school rejected your resignation. Try the route again."
        : "Back on campus. Attendance restored.",
    );
  }
  hit(x: number) {
    if (!this.player.hit(this.aliveTime, x)) return;
    this.state.health--;
    this.bus.emit("audio", "hit");
    this.bus.emit("audio", "stun");
    if (!this.controls.settings.reduced && this.controls.settings.screenShake)
      this.cameras.main.shake(100, 0.002);
    if (this.state.health <= 0) this.respawn();
  }
  update(_time: number, delta: number) {
    if (this.ended) return;
    const dt = Math.min(delta, 40);
    this.aliveTime += dt;
    const t = this.aliveTime,
      i = this.controls,
      p = this.player,
      s = p.sprite,
      l = this.level;

    this.fieldArt?.setScrollFactor(
      i.settings.graphics === "standard" ? 0.79 : 1,
      1,
    );
    i.pollPad();
    if (i.take("pause")) {
      this.bus.emit("pause", true);
      return;
    }
    if (this.inConversation) return;
    p.staminaEnabled = !!l.document?.mechanics.includes("stamina");
    p.update(t, dt, t < this.glitchUntil || this.state.battery < 16);
    if (this.costume) {
      const art = p.art;
      const facing = p.face;
      const x = art.x + facing * 7;
      const base = art.y;
      const artScale = Math.abs(art.scaleY) / 0.47;
      const visor = base - 56 * artScale;
      const hat = base - 73 * artScale;
      const detail = this.costume
        .clear()
        .setVisible(!p.hidden && art.visible)
        .setAlpha(art.alpha);
      if (this.cosmeticFlags.glasses)
        detail
          .lineStyle(1.4, 0x311a2a)
          .fillStyle(0xb93654)
          .fillRoundedRect(x - 9, visor, 19, 6, 2)
          .strokeRoundedRect(x - 9, visor, 19, 6, 2);
      if (this.cosmeticFlags.cap)
        detail
          .lineStyle(2, 0x291c2c)
          .fillStyle(0xf3d16a)
          .fillRoundedRect(x - 11, hat, 22, 6, 2)
          .strokeRoundedRect(x - 11, hat, 22, 6, 2)
          .lineBetween(x, hat, x - facing * 3, hat - 8)
          .fillCircle(x - facing * 3, hat - 9, 2);
      if (this.cosmeticFlags.accessory)
        detail
          .lineStyle(1.2, 0x311a2a)
          .fillStyle(0xe8a74f)
          .fillTriangle(x - 5, base - 26, x + 7, base - 26, x + 1, base - 34)
          .strokeTriangle(x - 5, base - 26, x + 7, base - 26, x + 1, base - 34);
    }
    p.alarmed = this.foes.some(
      (foe) =>
        foe.spec.kind === "ghost" &&
        foe.sprite.active &&
        Math.abs(foe.sprite.x - s.x) < 105,
    );
    if (t < this.concealUntil) p.art.setAlpha(0.38);
    this.tag.setPosition(s.x, s.y - (p.low ? 33 : 60)).setVisible(!p.hidden);
    const near = (x: number, y: number, range: number) =>
      Math.abs(x - s.x) < range && Math.abs(y - s.y) < 80;
    this.script?.tick(t, dt);
    if (i.take("interact")) {
      const scripted = this.script?.interact(s.x, s.y);
      const desk =
        p.low &&
        this.props.some(
          (o) => o.spec.kind === "desk" && near(o.image.x, o.image.y, 64),
        );
      if (scripted) {
        /* Authored interaction consumed the input. */
      } else if (this.deskHide || (!p.hidden && desk)) {
        this.deskHide = !this.deskHide;
        p.hidden = this.deskHide;
        s.setVelocity(0);
        this.bus.emit("audio", "hide");
        this.bus.emit(
          "line",
          p.hidden
            ? "Hidden under the desk. Press Interact to leave."
            : "Back in the corridor.",
        );
      } else if (near(l.exit.x, l.exit.y, 90)) {
        if (
          this.state.collected >= l.exit.requires &&
          (!this.script || (this.script.logic.complete && !this.script.locked))
        ) {
          p.react("victory");
          this.ended = true;
          this.comedy?.clear();
          this.bus.emit("audio", "door");
          if (l.document) {
            const seconds = t / 1000 + this.resumeSeconds;
            const deaths = this.state.deaths ?? 0;
            if (runMode === "daily" || runMode === "speedrun")
              finishSplit(
                timedCategory,
                timedAttempt,
                { id: l.document.id, seconds, deaths },
                levelIds,
                runMode !== "daily" || seconds <= daily.time,
              );
            else playEvent({ kind: "clear", level: l.document.id, deaths });
            const victory = cosmetics.find(
              (c) => c.id === profile().equipped.victory,
            );
            if (this.controls.settings.hud === "streamer")
              updateSessionStats({ clears: 1, seconds });
            if (victory) {
              this.bus.emit("line", victory.icon + " " + victory.name);
              if (!this.controls.settings.reduced)
                for (let index = 0; index < 14; index++) {
                  const particle = this.add
                    .rectangle(
                      s.x,
                      s.y - 25,
                      4,
                      7,
                      [0xf2be54, 0xb9f2da, 0xf591ac][index % 3],
                    )
                    .setDepth(21);
                  this.tweens.add({
                    targets: particle,
                    x: s.x + (index - 6) * 13,
                    y: s.y - 45 - (index % 4) * 13,
                    angle: index * 71,
                    alpha: 0,
                    duration: 700,
                    onComplete: () => particle.destroy(),
                  });
                }
            }
            recordClear(
              l.document.id,
              t / 1000 + this.resumeSeconds,
              Math.max(this.claimed.size, 0),
            );
          }
          this.bus.emit("rank", { seconds: t / 1000 + this.resumeSeconds });
          this.save();
          this.bus.emit("finish", this.state.level);
          return;
        } else this.bus.emit("line", l.objective.detail);
      } else if (
        this.props.some(
          (o) => o.spec.kind === "locker" && near(o.image.x, o.image.y, 60),
        )
      ) {
        this.bus.emit("audio", "locker");
        p.hidden = !p.hidden;
        if (p.hidden) {
          this.bus.emit("audio", "hide");
          if (l.audio?.lockerScare && !this.reacted.has("locker-scare")) {
            this.reacted.add("locker-scare");
            const [first, response] = l.audio.lockerScare;
            this.bus.emit("lockerScare", {
              first: { id: first, priority: 9, interruptible: false },
              response: { id: response, priority: 7 },
            });
          }
        }
        s.setVelocity(0);
        this.bus.emit(
          "line",
          p.hidden
            ? "Hidden. Press Interact to step out."
            : "Back in the corridor.",
        );
      } else if (this.held) {
        const target =
          this.lock &&
          !this.lock.open &&
          Math.abs(s.x - this.lock.spec.plate) < 85
            ? this.lock.spec.plate
            : s.x + p.face * 32;
        this.held.image
          .setStatic(false)
          .setSensor(false)
          .setCollidesWith(0xffffffff)
          .setPosition(
            target,
            target === this.lock?.spec.plate
              ? floor - this.held.spec.height / 2
              : s.y,
          )
          .setVelocity(0);
        this.bus.emit("audio", "switch");
        this.bus.emit("line", "Box placed.");
        this.held = undefined;
      } else {
        this.held = this.props.find(
          (o) => o.spec.kind === "box" && near(o.image.x, o.image.y, 70),
        );
        if (this.held) {
          this.bus.emit("audio", "pickup");
          p.perform("pickup", t, 240);
          this.held.image.setStatic(true).setSensor(true).setCollidesWith(0);
          this.bus.emit(
            "line",
            "Box picked up. Interact to place it or use Attack to throw.",
          );
        } else if (
          !this.level.document?.entities.some(
            (e) =>
              e.kind === "switch" &&
              Math.abs(s.x - e.x) <= e.width / 2 &&
              Math.abs(s.y - e.y) <= e.height / 2,
          )
        )
          if (!this.actors?.interact(s, t)) this.comedy?.respond();
      }
    }
    if (this.held) this.held.image.setPosition(s.x + p.face * 31, s.y - 10);
    const attack = i.take("attack") && !p.hidden && t - this.lastAttack > 330;
    if (attack) {
      this.lastAttack = t;
      if (
        !l.document?.mechanics.some(
          (m) => m === "principal-office" || m === "hod-arena",
        )
      )
        this.actors?.attack(
          s,
          p.face,
          l.document?.mechanics.includes("paper-throw") ? "paper" : "backpack",
          t,
        );
      p.perform("throw", t, 220);
      this.bus.emit("audio", "throw");
      const arc = this.add
        .arc(
          s.x + p.face * 26,
          s.y,
          29,
          p.face > 0 ? -65 : 115,
          p.face > 0 ? 65 : 245,
          false,
        )
        .setStrokeStyle(3, 0xffde99)
        .setDepth(7);
      this.time.delayedCall(130, () => arc.destroy());
      if (this.held) {
        this.thrown = this.held;
        this.held.image
          .setStatic(false)
          .setSensor(false)
          .setCollidesWith(0xffffffff)
          .setVelocity(p.face * 12, -4);
        this.held = undefined;
      }
    }
    this.lock?.update(this.props, this.held);
    if (i.take("power") && this.state.power) {
      this.state.power = false;
      this.state.battery = 100;
      p.immune = t + 3500;
      this.concealUntil = t + 1700;
      this.bus.emit("audio", "power");
      this.bus.emit("line", "Chai boost! Shield up for 3 seconds.");
    }
    this.state.battery = Math.max(
      l.document?.mechanics.includes("battery-blackout") ? 1 : 8,
      this.state.battery - dt * 0.00085,
    );
    this.items.forEach((o, n) => {
      if (!o.visible) return;
      const item = l.document?.entities.filter((e) => e.kind === "item")[n];
      if (item && !this.script?.canCollect(item.id)) return;
      o.y = l.items[n].y + (i.settings.reduced ? 0 : Math.sin(t / 380 + n) * 4);
      if (near(o.x, o.y, 32) && Math.abs(o.y - s.y) < 45) {
        o.setVisible(false);
        this.claim(n);
        this.bus.emit("line", "Attendance slip recovered!");
      }
    });
    const deskBanter = l.audio?.deskBanter;
    if (
      deskBanter &&
      this.props.some(
        (o) => o.spec.kind === "falling" && Math.abs(o.spec.x - s.x) < 310,
      ) &&
      !this.reacted.has("desk-warning")
    ) {
      this.reacted.add("desk-warning");
      this.bus.emit("voice", {
        id: deskBanter[0],
        priority: 5,
        interruptible: false,
      });
    }
    updateHazards(
      this,
      this.props,
      p,
      t,
      near,
      (x) => this.hit(x),
      this.bus,
      () => {
        if (deskBanter) {
          this.bus.emit("voice", {
            id: deskBanter[1],
            priority: 5,
            interruptible: false,
          });
          this.bus.emit("voice", { id: deskBanter[2], priority: 5 });
        }
      },
    );
    this.actors?.update(
      t,
      dt,
      {
        x: s.x,
        y: s.y,
        concealed: p.hidden || t < this.concealUntil,
        crouched: p.low,
        noise: playerNoise(
          p.body.velocity.x,
          Math.abs(p.body.velocity.y) > 1.2,
          p.low,
          t - this.lastAttack < 180,
        ),
      },
      false,
      !!l.document?.mechanics.includes("stealth"),
    );
    let intensity = this.state.battery < 22 ? 0.4 : 0;
    for (const foe of this.foes) {
      const e = foe.spec,
        f = foe.sprite;
      if (!f.active) continue;
      if (this.script?.attendance?.handles(foe)) {
        intensity = Math.max(
          intensity,
          this.script.attendance.update(foe, t, dt),
        );
        continue;
      }
      if (
        !advanceEnemy(
          foe,
          s,
          p.hidden || t < this.concealUntil,
          this.claimed.size,
          l.exit.x,
          t,
          dt,
        )
      )
        continue;
      if (e.kind === "bell" && this.claimed.size >= (l.boss?.health ?? 3)) {
        f.setVisible(false);
        foe.bell?.setVisible(false);
        continue;
      }
      const movingToward = s.x - f.x;
      if (e.kind === "paper") {
        f.setRotation(Math.sin(t / 170) * 0.22).setScale(
          0.7 + Math.sin(t / 95) * 0.09,
          0.72,
        );
      } else if (e.kind === "ghost") {
        pose(f, this.speaker === "ghost" ? "speak" : "float");
        f.setRotation(i.settings.reduced ? 0 : Math.sin(t / 280) * 0.05);
        foe.glow
          ?.setPosition(f.x, f.y - 1)
          .setAlpha(0.6 + Math.sin(t / 160) * 0.21);
        foe.percentage
          ?.setPosition(f.x + 24, f.y - 37)
          .setAlpha(i.settings.reduced ? 0.8 : 0.56 + Math.sin(t / 90) * 0.35);
      } else if (e.kind === "samosa") {
        f.setFlipX(true);
        pose(
          f,
          this.speaker === "samosa"
            ? "speak"
            : movingToward > -325
              ? "run"
              : "idle",
        );
      } else {
        f.setFlipX(movingToward > 0).setOrigin(
          0.5,
          (184 - (floor - f.y) / 0.49) / 192,
        );
        pose(
          f,
          this.speaker === "principal"
            ? "speak"
            : t < this.glitchUntil
              ? "hurt"
              : "walk",
        );
        foe.bell
          ?.setPosition(f.x + (movingToward > 0 ? 36 : -36), f.y - 27)
          .setRotation(t < this.glitchUntil ? Math.sin(t / 45) * 0.35 : 0);
      }
      const distance = Math.abs(f.x - s.x);
      if (f.visible && !p.hidden) {
        intensity = Math.max(
          intensity,
          Math.max(0, 1 - distance / 440) * (e.kind === "bell" ? 1 : 0.72),
        );
        const reaction = l.audio?.reactions?.[e.kind];
        if (reaction && distance < 235 && !this.reacted.has(reaction)) {
          this.reacted.add(reaction);
          if (!i.settings.reduced) p.perform("surprised", t, 220);
          this.bus.emit("audio", "detect");
          this.bus.emit("voice", { id: reaction, priority: 4 });
        }
      }
      if (e.kind === "bell" && near(f.x, f.y, 250) && t > this.nextRing) {
        this.nextRing = t + 4800;
        this.glitchUntil = t + 1100;
        this.bus.emit("audio", "detect");
        this.bus.emit("line", "Time glitch! The bell stole a second.");
      }
      const box = this.thrown?.image;
      const thrownHit =
        box?.active &&
        Math.abs(box.body!.velocity.x) > 2 &&
        Math.abs(box.x - f.x) < 45 &&
        Math.abs(box.y - f.y) < 45;
      if (
        ((attack && near(f.x, f.y, 76)) || thrownHit) &&
        t - foe.hitAt > 520
      ) {
        foe.hitAt = t;
        if (e.kind === "bell") {
          this.script?.logic.signal(
            "phase",
            (e as { id?: string }).id,
            this.claimed.size + 1,
          );
          this.claim(this.claimed.size);
          if (this.claimed.size === l.boss?.health) {
            this.bus.emit("audio", "achievement");
            this.script?.logic.signal("defeat", (e as { id?: string }).id);
            this.script?.logic.match("boss", (e as { id?: string }).id);
            this.bus.emit("voice", { id: "achievement-comeback", priority: 5 });
          }
        } else {
          if (e.kind === "samosa") this.claim(0);
          if (e.kind === "samosa") {
            const reaction = this.add
              .sprite(f.x, f.y, "samosa-goblin", 21)
              .setScale(0.4)
              .setOrigin(0.5, 0.66)
              .setDepth(5);
            this.tweens.add({
              targets: reaction,
              y: f.y - 34,
              alpha: 0,
              duration: 300,
              onComplete: () => reaction.destroy(),
            });
          }
          this.script?.logic.signal("defeat", (e as { id?: string }).id);
          this.script?.logic.match("retrieve", (e as { id?: string }).id);
          f.destroy();
        }
        this.bus.emit("audio", "hit");
        continue;
      }
      if (
        e.kind !== "samosa" &&
        near(f.x, f.y, 28) &&
        Math.abs(s.y - f.y) < 46 &&
        t - foe.hitAt > 700
      )
        this.hit(f.x);
      if (e.kind === "ghost" && near(f.x, f.y, 135) && !p.hidden)
        this.director.encounter(t);
    }
    if (
      !this.state.checkpoint &&
      (l.document?.legacy
        ? s.x >= l.checkpoint.x
        : near(l.checkpoint.x, l.checkpoint.y, 36))
    ) {
      this.state.checkpoint = true;
      this.state.power = true;
      this.save();
      this.bus.emit("audio", "checkpoint");
      const pool = l.audio?.checkpoints ?? [];
      const id = pool[Math.floor(Math.random() * pool.length)];
      if (id) this.bus.emit("voice", { id, priority: 4 });
      const flare = this.add
        .circle(l.checkpoint.x, s.y, 12)
        .setDepth(8)
        .setStrokeStyle(2, 0x95ebc3);
      this.tweens.add({
        targets: flare,
        scale: 3,
        alpha: 0,
        duration: 420,
        onComplete: () => flare.destroy(),
      });
      this.bus.emit("line", "Checkpoint saved. Chai boost refilled.");
    }
    this.director.enter(s.x);
    this.comedy?.tick();
    if (Math.abs(p.body.velocity.x) > 0.5 || p.hidden) this.idleSince = t;
    if (!this.warnedIdle && t - this.idleSince > 28000) {
      this.warnedIdle = true;
      this.bus.emit("voice", { id: "idle-roast", priority: 0 });
    }
    if (s.y > 490) this.respawn();
    this.state.x = Math.round(s.x);
    this.state.hidden = p.hidden;
    if (t - this.lastHud > 75 || t < this.lastHud) {
      this.lastHud = t;
      this.bus.emit("audioWorld", { x: s.x, intensity, hidden: p.hidden });
      this.state.stamina = p.staminaEnabled ? Math.round(p.stamina) : undefined;
      this.state.seconds = this.resumeSeconds + t / 1000;
      this.state.bossProgress = l.document?.bossPhases?.length
        ? l.document.bossPhases.filter((phase) =>
            this.script?.logic.done(phase.goal),
          ).length +
          "/" +
          l.document.bossPhases.length
        : undefined;
      this.bus.emit("hud", { ...this.state });
      if (this.script && !l.document?.legacy)
        this.bus.emit(
          "objectiveText",
          this.script.logic.complete
            ? "Reach the exit bell and press E"
            : l
                .document!.objectives.filter(
                  (g) =>
                    !g.hidden &&
                    this.script!.logic.available(g.id) &&
                    !this.script!.logic.done(g.id),
                )
                .map((g) => g.title)
                .join(" · ") || "Reach the exit bell and press E",
        );
    }
  }
}
