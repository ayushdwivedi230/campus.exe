import type Phaser from "phaser";
import type { Bus } from "../core/model";
import type { Player } from "./player";
import type { createProp } from "./world";
export function updateHazards(
  scene: Phaser.Scene,
  props: ReturnType<typeof createProp>[],
  p: Player,
  t: number,
  near: (x: number, y: number, r: number) => boolean,
  hit: (x: number) => void,
  bus: Bus,
  falling?: (x: number) => void,
) {
  const s = p.sprite;
  for (const o of props) {
    if (!o.image.active) continue;
    const { kind, x, y } = o.spec;
    if (kind === "moving") o.image.setPosition(x + Math.sin(t / 850) * 65, y);
    if (
      kind === "breakable" &&
      !o.fired &&
      near(o.image.x, o.image.y, 50) &&
      s.y < y
    ) {
      o.fired = true;
      scene.time.delayedCall(320, () => {
        if (o.image.active) {
          o.image.destroy();
          bus.emit("audio", "break");
        }
      });
    }
    if (kind === "falling" && !o.fired && Math.abs(s.x - x) < 84) {
      o.fired = true;
      o.image.setStatic(false);
      falling?.(x);
      scene.time.delayedCall(310, () => bus.emit("audio", "impact"));
    }
    if (
      kind === "falling" &&
      o.image.body &&
      o.image.body.velocity.y > 2 &&
      near(o.image.x, o.image.y, 38)
    )
      hit(x);
    if (
      kind === "bounce" &&
      near(x, y, 40) &&
      s.y < y &&
      s.y > y - 45 &&
      p.body.velocity.y >= 0
    )
      s.setVelocityY(-15);
  }
}
