import { enemyArt } from "./characters";
import Phaser from "phaser";
import type { Interactable, Enemy } from "../core/model";
import { floor } from "../levels/campaign";
export type PhysicsImage = Phaser.Physics.Matter.Image;
export function createProp(s: Phaser.Scene, p: Interactable) {
  const { width: w, height: h, kind: k } = p,
    key = "prop-" + k + w + "x" + h;
  if (!s.textures.exists(key)) {
    const g = s.make.graphics({});
    const rect = (x: number, y: number, a: number, b: number, c: number) => {
      g.fillStyle(c).fillRect(x, y, a, b);
    };
    const ink = 0x211e35,
      wood = 0xa76d50,
      metal = 0x525874,
      light = 0xcf9771;
    if (k === "desk" || k === "chair") {
      rect(5, 8, 6, h - 8, ink);
      rect(w - 11, 8, 6, h - 8, ink);
      rect(0, 0, w, 9, wood);
      rect(0, 0, w, 3, light);
      rect(9, 10, w - 18, 5, 0x654655);
    } else if (k === "locker" || k === "door") {
      rect(0, 0, w, h, ink);
      rect(3, 3, w - 6, h - 5, metal);
      rect(5, 5, w - 10, 2, 0x9ba4bd);
      for (let y = 10; y < 23; y += 5) rect(8, y, w - 16, 2, ink);
      rect(w - 10, h / 2, 3, 9, 0xffd68f);
    } else if (k === "box" || k === "falling") {
      rect(0, 0, w, h, ink);
      rect(2, 2, w - 4, h - 4, wood);
      for (let x = 5; x < w - 5; x += 9) rect(x, 3, 2, h - 6, 0x794d48);
      for (let x = 3; x < w - 5; x++)
        rect(x, Math.floor((x * h) / w), 4, 4, light);
      rect(1, 2, w - 2, 4, light);
      rect(1, h - 6, w - 2, 4, light);
    } else {
      rect(0, 0, w, h, ink);
      rect(2, 2, w - 4, h - 4, metal);
      rect(
        1,
        1,
        w - 2,
        4,
        k === "bounce" ? 0x71ebbf : k === "breakable" ? light : 0xa991df,
      );
      for (let x = 7; x < w - 6; x += 12) rect(x, 8, 5, 3, 0x272a42);
    }
    g.generateTexture(key, w, h);
    g.destroy();
  }
  const dynamic = k === "box" || k === "chair";
  const image = s.matter.add
    .image(p.x, p.y, key, undefined, {
      isStatic: !dynamic,
      isSensor: k === "locker" || k === "door",
    })
    .setFixedRotation()
    .setDepth(3);
  if (image.body)
    (image.body as MatterJS.BodyType).label =
      k === "desk" || k === "chair" || k === "box"
        ? "surface:wood"
        : k === "bounce"
          ? "surface:glitch"
          : k;
  image.setFriction(0.45);
  return { spec: p, image, fired: false };
}
export function spawnEnemy(s: Phaser.Scene, e: Enemy) {
  return { spec: e, ...enemyArt(s, e), hitAt: -10000 };
}
export function camera(
  s: Phaser.Scene,
  target: Phaser.GameObjects.GameObject,
  width: number,
) {
  const c = s.cameras.main;
  c.setBounds(0, 0, width, 400);
  c.startFollow(target, true, 0.12, 0.15);
  c.setFollowOffset(-s.scale.width * 0.17, 0);
  c.roundPixels = true;
}
export function backdrop(s: Phaser.Scene, width: number, key: string,height=400) {
  s.add
    .tileSprite(0, 0, width, height, key)
    .setOrigin(0)
    .setTileScale(1.25)
    .setDepth(-5);
  s.matter.add.rectangle(width / 2, floor + 40, width, 80, {
    isStatic: true,
    label: "ground",
  });
  s.matter.world.setBounds(0, -280, width, height+450, 40, true, true, false, false);
}
export function label(
  s: Phaser.Scene,
  x: number,
  y: number,
  t: string,
  c = "#dbd4ed",
) {
  return s.add
    .text(x, y, t, {
      fontFamily: "monospace",
      fontSize: "12px",
      fontStyle: "bold",
      color: c,
      backgroundColor: "#211d33",
      padding: { x: 6, y: 3 },
    })
    .setOrigin(0.5)
    .setDepth(7);
}
export function slip(s: Phaser.Scene, x: number, y: number) {
  const g = s.add.graphics();
  g.fillStyle(0xbc92ff, 0.17).fillCircle(0, 0, 26);
  g.fillStyle(0xfcda8d).fillRect(-11, -14, 22, 28);
  g.fillStyle(0xce8f57)
    .fillRect(-8, -9, 15, 3)
    .fillRect(-8, -3, 12, 2)
    .fillRect(-8, 2, 9, 2);
  g.fillStyle(0x84608f).fillRect(2, 6, 6, 5);
  g.fillStyle(0xffecb6)
    .fillRect(-23, -5, 6, 2)
    .fillRect(-21, -7, 2, 6)
    .fillRect(17, 9, 5, 2);
  return g.setPosition(x, y).setRotation(0.12).setDepth(4);
}
