import Phaser from "phaser";
import type { Enemy, Level } from "../core/model";

import { characterPath } from "../ui/character-path";
export { characterPath };
export const voiceCharacters: Record<string, string> = {
  backbencher: "backbencher",
  ghost: "attendance-ghost",
  bro: "bro-exe",
  principal: "principal",
  professor: "professor",
  pt: "pt-sir",
  topper: "topper",
  mom: "mom-bot",
  samosa: "samosa-goblin",
  demon: "procrastination-demon",
};

const rigs = {
  ghost: { id: "attendance-ghost", scale: 0.48, origin: 0.59 },
  samosa: { id: "samosa-goblin", scale: 0.4, origin: 0.66 },
  bell: { id: "principal", scale: 0.49, origin: 0.44 },
} as const;

const sequences = {
  idle: [0, 0, 0, 1, 1, 0, 0, 2, 3, 0],
  walk: [4, 5, 6, 7, 8, 9],
  run: [10, 11, 12, 13, 14, 15],
  jump: [16],
  fall: [17],
  land: [18],
  crouch: [19],
  hurt: [20],
  defeat: [21],
  victory: [22, 23],
  speak: [24, 25],
  float: [0, 1, 3, 1],
  slide: [19, 18, 19],
  hidden: [19, 19, 3],
  pickup: [18, 19, 18, 0],
  throw: [20, 16, 17, 0],
  surprised: [22, 17, 0],
  scared: [22, 21, 20, 0],
  awkward: [5, 5, 7, 8, 8, 6],
  panic: [10, 12, 14, 11, 13, 15],
} as const;

export type Pose = keyof typeof sequences;

const activeCharacters = (level: Level) => {
  const ids = ["backbencher"];
  if (level.audio?.checkpoints.includes("save-bro") || level.audio?.deskBanter)
    ids.push("bro-exe");
  for (const { kind } of [
    ...level.enemies,
    ...(level.boss ? [level.boss] : []),
  ])
    if (kind !== "paper") ids.push(rigs[kind].id);
  return [...new Set(ids)];
};

export function loadCharacterArt(scene: Phaser.Scene, level: Level) {
  for (const id of activeCharacters(level))
    if (!scene.textures.exists(id))
      scene.load.spritesheet(
        id,
        characterPath(id, "atlas").replace(/\.png$/, ".webp"),
        {
          frameWidth: 160,
          frameHeight: 192,
        },
      );
  if (
    level.enemies.some(({ kind }) => kind === "paper") &&
    !scene.textures.exists("paper")
  )
    scene.load.image("paper", characterPath("assignment", "sprite"));
  if (level.boss && !scene.textures.exists("school-bell"))
    scene.load.spritesheet("school-bell", "./art/bell.png", {
      frameWidth: 64,
      frameHeight: 64,
    });
}

export function animateCharacters(scene: Phaser.Scene, level: Level) {
  for (const id of activeCharacters(level)) registerRig(scene, id);
  if (scene.textures.exists("paper"))
    scene.textures.get("paper").setFilter(Phaser.Textures.FilterMode.LINEAR);
}

export function registerRig(scene: Phaser.Scene, id: string) {
  scene.textures.get(id).setFilter(Phaser.Textures.FilterMode.LINEAR);
  for (const [pose, frames] of Object.entries(sequences)) {
    const key = id + ":" + pose;
    if (!scene.anims.exists(key)) {
      scene.anims.create({
        key,
        frames: frames.map((frame) => ({ key: id, frame })),
        frameRate:
          pose === "idle" ? 5 : pose === "run" ? 16 : pose === "walk" ? 11 : 8,
        repeat: -1,
      });
    }
  }
}

export function releaseRig(scene: Phaser.Scene, key: string) {
  if (!key.startsWith("wardrobe:")) return;
  for (const name of Object.keys(sequences))
    scene.anims.remove(key + ":" + name);
  scene.textures.remove(key);
}

export function pose(sprite: Phaser.GameObjects.Sprite, name: Pose) {
  const key = sprite.texture.key + ":" + name;
  if (sprite.anims.currentAnim?.key !== key || !sprite.anims.isPlaying)
    sprite.play(key);
}

export function enemyArt(scene: Phaser.Scene, enemy: Enemy) {
  const rig = enemy.kind === "paper" ? undefined : rigs[enemy.kind];
  const sprite = scene.add
    .sprite(enemy.x, enemy.y, rig?.id ?? "paper")
    .setDepth(4);
  if (rig) {
    sprite.setScale(rig.scale).setOrigin(0.5, rig.origin);
    pose(sprite, enemy.kind === "ghost" ? "float" : "walk");
  } else {
    sprite.setDisplaySize(49, 53);
  }
  const glow =
    enemy.kind === "ghost"
      ? scene.add
          .circle(enemy.x, enemy.y - 4, 30, 0x8deaff, 0.14)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(3.8)
      : undefined;
  const percentage =
    enemy.kind === "ghost"
      ? scene.add
          .text(enemy.x, enemy.y - 34, "74.99%", {
            fontFamily: "monospace",
            fontSize: "13px",
            fontStyle: "bold",
            color: "#ff9d9d",
            stroke: "#401e29",
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(5)
      : undefined;
  const bell =
    enemy.kind === "bell"
      ? scene.add
          .sprite(enemy.x + 43, enemy.y - 23, "school-bell")
          .setScale(0.48)
          .setDepth(5)
      : undefined;
  sprite.once("destroy", () => {
    glow?.destroy();
    percentage?.destroy();
    bell?.destroy();
  });
  return { sprite, glow, percentage, bell };
}
