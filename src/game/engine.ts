import Phaser from "phaser";
import { CampusScene } from "./scene";
import { Bus } from "../core/model";
import { Input } from "../core/services";
export function launch(
  parent: HTMLElement,
  bus: Bus,
  input: Input,
  scene: Phaser.Scene = new CampusScene(bus, input),
) {
  const key = scene.sys.settings.key;
  const size = () =>
    Math.max(
      420,
      Math.round((400 * parent.clientWidth) / Math.max(1, parent.clientHeight)),
    );
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: size(),
    height: 400,
    backgroundColor: "#44405a",
    pixelArt: true,
    antialias: false,
    render: { roundPixels: true },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: {
      default: "matter",
      matter: { gravity: { x: 0, y: 1.1 }, enableSleeping: false },
    },
    scene: [scene],
    audio: { noAudio: true },
    banner: false,
  });
  const resize = new ResizeObserver(() => {
    if (game.isBooted) {
      game.scale.resize(size(), 400);
      scene.cameras?.main?.setFollowOffset(-size() * 0.17, 0);
    }
  });
  resize.observe(parent);
  return {
    pause(on: boolean) {
      if (on) game.scene.pause(key);
      else game.scene.resume(key);
    },
    restart() {
      game.scene.stop(key);
      game.scene.start(key);
    },
    destroy() {
      resize.disconnect();
      game.destroy(true);
    },
  };
}
