import Phaser from "phaser";
import { registerRig } from "./characters";
import { standardAppearance, type Appearance } from "../actors/appearance";

const palettes = {
  campus: [0.94, 1, 1.12],
  mint: [0.61, 1.06, 0.96],
  berry: [1.18, 0.73, 1.04],
} as const;
export function loadWardrobe(scene: Phaser.Scene) {
  if (!scene.textures.exists("student-side-part"))
    scene.load.spritesheet(
      "student-side-part",
      "./assets/characters/campus-student/atlas.webp",
      { frameWidth: 160, frameHeight: 192 },
    );
}

/** Assemble a color-treated atlas while retaining the imported outlines and animation frames. */
export function styledRig(scene: Phaser.Scene, appearance: Appearance) {
  if (
    Object.keys(standardAppearance).every((key) => {
      const setting = key as keyof Appearance;
      return standardAppearance[setting] === appearance[setting];
    })
  )
    return "backbencher";
  const sourceKey =
    appearance.hair === "side-part" ? "student-side-part" : "backbencher";
  if (!scene.textures.exists(sourceKey)) return "backbencher";
  const source = scene.textures.get(sourceKey);
  const key = "wardrobe:" + Object.values(appearance).join(":");
  if (scene.textures.exists(key)) return key;
  const image = source.getSourceImage() as HTMLImageElement;
  const canvas = scene.textures.createCanvas(key, image.width, image.height);
  if (!canvas) return sourceKey;
  const ctx = canvas.getContext();
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, image.width, image.height);
  const skin =
    appearance.skin === "deep" ? 0.69 : appearance.skin === "warm" ? 0.87 : 1;
  const palette = palettes[appearance.palette];
  for (let i = 0; i < pixels.data.length; i += 4) {
    const r = pixels.data[i],
      g = pixels.data[i + 1],
      b = pixels.data[i + 2],
      a = pixels.data[i + 3];
    if (a < 20) continue;
    const y = Math.floor(i / 4 / image.width) % 192,
      x = ((i / 4) % image.width) % 160;
    if (r > 95 && r > g * 1.17 && g > b * 1.14 && y < 140 && skin < 1) {
      pixels.data[i] = r * skin;
      pixels.data[i + 1] = g * skin * 0.95;
      pixels.data[i + 2] = b * skin * 0.94;
    }
    if (
      y > 72 &&
      y < 143 &&
      r > 115 &&
      Math.max(r, g, b) - Math.min(r, g, b) < 40
    ) {
      const shade =
        appearance.outfit === "hoodie"
          ? 0.64
          : appearance.outfit === "casual"
            ? 0.83
            : 1;
      const seam =
        appearance.outfit === "hoodie" &&
        (x % 17 === 5 || x % 17 === 6) &&
        y > 91 &&
        y < 130
          ? 0.59
          : 1;
      const stripe =
        appearance.outfit === "casual" && y >= 112 && y < 120 ? 1.28 : 1;
      for (let c = 0; c < 3; c++)
        pixels.data[i + c] =
          pixels.data[i + c] * palette[c] * shade * seam * stripe;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  for (const frame of source.getFrameNames()) {
    const { cutX, cutY, cutWidth, cutHeight } = source.get(frame);
    canvas.add(frame, 0, cutX, cutY, cutWidth, cutHeight);
  }
  if (appearance.backpack !== "none") {
    for (let frame = 0; frame < 26; frame++) {
      const px = (frame % 7) * 160 + 57,
        py = Math.floor(frame / 7) * 192 + 106;
      ctx.fillStyle = "#251e36";
      ctx.beginPath();
      ctx.roundRect(px - 6, py - 5, 15, 18, 4);
      ctx.fill();
      ctx.fillStyle = appearance.backpack === "patch" ? "#f7c36e" : "#87e1d2";
      ctx.beginPath();
      ctx.roundRect(px - 4, py - 3, 11, 14, 3);
      ctx.fill();
      ctx.fillStyle = "#5b3e64";
      ctx.fillRect(px - 2, py + 4, 7, 2);
    }
  }
  canvas.refresh();
  registerRig(scene, key);
  return key;
}
