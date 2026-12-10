import type Phaser from "phaser";
import type { Bus } from "../core/model";
import { createProp, label } from "./world";
export interface LockPuzzle {
  plate: number;
  gate: number;
}
export class ArchiveLock {
  gate: ReturnType<typeof createProp>;
  plate: Phaser.GameObjects.Rectangle;
  caption: Phaser.GameObjects.Text;
  open = false;
  constructor(
    readonly scene: Phaser.Scene,
    readonly spec: LockPuzzle,
    readonly bus: Bus,
  ) {
    this.gate = createProp(scene, {
      kind: "wall",
      x: spec.gate,
      y: 211,
      width: 28,
      height: 260,
    });
    this.plate = scene.add
      .rectangle(spec.plate, 338, 83, 6, 0xe6b46d)
      .setDepth(3);
    this.caption = label(scene, spec.plate, 251, "BOX → SWITCH", "#ffe1a5");
  }
  update(
    boxes: ReturnType<typeof createProp>[],
    carrying: ReturnType<typeof createProp> | undefined,
  ) {
    if (this.open) return;
    const pressed = boxes.some(
      (o) =>
        o !== carrying &&
        o.spec.kind === "box" &&
        Math.abs(o.image.x - this.spec.plate) < 48 &&
        o.image.y > 306,
    );
    if (pressed) {
      this.open = true;
      this.bus.emit("audio","unlock");
      this.gate.image.destroy();
      this.plate.setFillStyle(0x89e4ae);
      this.caption.setText("OPEN");
      this.bus.emit(
        "line",
        "Office unlocked. The box has better attendance than you.",
      );
    }
  }
}
