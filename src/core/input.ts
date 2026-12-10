import type { Action } from "./model";
import type { Settings } from "./settings";
export function activePad() {
  try {
    return Array.from(navigator.getGamepads?.() ?? []).find(
      (p) => p?.connected,
    );
  } catch {
    return undefined;
  }
}
const padButtons: Partial<Record<Action, number>> = {
  jump: 0,
  interact: 2,
  attack: 1,
  power: 3,
  sprint: 5,
  dash: 4,
  down: 13,
  pause: 9,
  left: 14,
  right: 15,
};
export class Input {
  private padHeld = new Set<Action>();
  held = new Set<string>();
  presses = new Set<Action>();
  touchHeld = new Set<Action>();
  enabled = true;
  constructor(public settings: Settings) {
    window.addEventListener("keydown", this.down);
    window.addEventListener("keyup", this.up);
    window.addEventListener("blur", this.clear);
  }
  down = (e: KeyboardEvent) => {
    if (
      !this.enabled ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLInputElement ||
      (e.target instanceof HTMLButtonElement &&
        ["Space", "Enter"].includes(e.code))
    )
      return;
    for (const [a, codes] of Object.entries(this.settings.bindings)) {
      if (codes.includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) this.presses.add(a as Action);
        this.held.add(e.code);
      }
    }
  };
  up = (e: KeyboardEvent) => {
    this.held.delete(e.code);
  };
  pollPad() {
    const next = new Set<Action>();
    const pad = this.settings.gamepad ? activePad() : null;
    if (pad && this.enabled) {
      for (const [key, button] of Object.entries(padButtons))
        if (pad.buttons[button]?.pressed) next.add(key as Action);
      if (pad.axes[0] < -0.34) next.add("left");
      if (pad.axes[0] > 0.34) next.add("right");
      if (pad.axes[1] > 0.55) next.add("down");
      for (const action of next)
        if (!this.padHeld.has(action)) this.presses.add(action);
    }
    this.padHeld = next;
  }
  active(a: Action) {
    return (
      this.touchHeld.has(a) ||
      this.padHeld.has(a) ||
      this.settings.bindings[a].some((k) => this.held.has(k))
    );
  }
  take(a: Action) {
    return this.presses.delete(a);
  }
  touch(a: Action, on: boolean) {
    if (on) {
      this.touchHeld.add(a);
      this.presses.add(a);
    } else this.touchHeld.delete(a);
  }
  clear = () => {
    this.held.clear();
    this.presses.clear();
    this.touchHeld.clear();
    this.padHeld.clear();
  };
  destroy() {
    window.removeEventListener("keydown", this.down);
    window.removeEventListener("keyup", this.up);
    window.removeEventListener("blur", this.clear);
  }
}
