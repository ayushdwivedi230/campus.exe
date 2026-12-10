export type Point = { x: number; y: number };
export type State =
  | "idle"
  | "patrol"
  | "investigate"
  | "suspicious"
  | "alert"
  | "chase"
  | "attack"
  | "search"
  | "retreat"
  | "stunned"
  | "recover"
  | "friendly"
  | "cinematic";
export type Temper = "hostile" | "neutral" | "friendly";
export interface Perception {
  sight: number;
  cone: number;
  hearing: number;
  vertical: number;
  phase?: boolean;
}
export interface Target extends Point {
  concealed: boolean;
  noise: number;
  crouched?: boolean;
}
export interface Tuning {
  temper: Temper;
  perception: Perception;
  patrol: number;
  reach: number;
  windup: number;
  recovery: number;
  teleport?: { range: number; cooldown: number };
}
export interface Frame {
  at: number;
  dt: number;
  self: Point;
  target: Target;
  face: number;
  blocked: (from: Point, to: Point) => boolean;
  safe: boolean;
}
export interface Intent {
  state: State;
  destination?: Point;
  strike?: boolean;
  teleport?: Point;
}
export const distance = (a: Point, b: Point) =>
  Math.hypot(b.x - a.x, b.y - a.y);

export function perceive(p: Perception, frame: Frame) {
  const { self, target, face } = frame;
  const d = distance(self, target);
  const obstruction = !p.phase && frame.blocked(self, target);
  const bearing = Math.abs(
    Math.atan2(target.y - self.y, (target.x - self.x) * face),
  );
  const seen =
    !target.concealed &&
    !obstruction &&
    d <= p.sight &&
    Math.abs(target.y - self.y) <= p.vertical &&
    bearing <= p.cone / 2;
  const heard =
    !target.concealed &&
    target.noise > 0 &&
    d <= p.hearing * target.noise * (obstruction ? 0.38 : 1);
  return { seen, heard, d };
}

export class Brain {
  state: State = "idle";
  suspicion = 0;
  lastKnown?: Point;
  temper: Temper;
  since = 0;
  private lastNotice = -Infinity;
  private lastTeleport = -Infinity;
  private stunUntil = 0;
  private scriptedUntil = 0;

  constructor(
    readonly origin: Point,
    readonly config: Tuning,
  ) {
    this.temper = config.temper;
  }
  set(state: State, at: number) {
    if (this.state !== state) {
      this.state = state;
      this.since = at;
    }
  }
  stun(at: number, duration = 450) {
    this.stunUntil = at + duration;
    this.set("stunned", at);
  }
  cinematic(at: number, duration: number) {
    this.scriptedUntil = at + duration;
    this.set("cinematic", at);
  }
  allegiance(temper: Temper, at: number) {
    this.temper = temper;
    this.suspicion = 0;
    this.lastKnown = undefined;
    this.set("idle", at);
  }

  step(frame: Frame): Intent {
    const { at, dt, target, self, safe } = frame;
    const config = this.config;
    const { seen, heard, d } = perceive(config.perception, frame);
    const result = (destination?: Point): Intent => ({
      state: this.state,
      destination,
    });
    if (at < this.stunUntil) {
      this.set("stunned", at);
      return result();
    }
    if (at < this.scriptedUntil) {
      this.set("cinematic", at);
      return result();
    }
    if (this.state === "stunned" || this.state === "cinematic")
      this.set("recover", at);
    if (this.state === "recover" && at - this.since < config.recovery)
      return result();
    if (this.temper === "friendly") {
      this.set("friendly", at);
      return result(d > 90 ? target : undefined);
    }
    if (safe && this.temper === "hostile") {
      this.set("retreat", at);
      return result(this.origin);
    }
    if (seen || heard) {
      this.lastKnown = { x: target.x, y: target.y };
      this.lastNotice = at;
    }
    this.suspicion = Math.max(
      0,
      Math.min(
        1,
        this.suspicion + dt * (seen ? 0.004 : heard ? 0.0015 : -0.001),
      ),
    );
    if (this.state === "attack" && this.temper === "hostile") {
      if (at - this.since < config.windup) return result();
      this.set("recover", at);
      return {
        ...result(),
        strike:
          !safe &&
          !target.concealed &&
          d <= config.reach + 13 &&
          (seen || !frame.blocked(self, target)),
      };
    }
    if (
      this.temper === "hostile" &&
      this.suspicion >= 0.8 &&
      (seen || (d < config.reach && heard))
    ) {
      if (
        this.state !== "alert" &&
        this.state !== "chase" &&
        this.state !== "recover"
      ) {
        this.set("alert", at);
        return result();
      }
      if (this.state === "alert" && at - this.since < 180) return result();
      if (d <= config.reach) {
        this.set("attack", at);
        return result();
      }
      this.set("chase", at);
      const warp = config.teleport;
      if (
        warp &&
        seen &&
        d >= warp.range &&
        at - this.lastTeleport >= warp.cooldown &&
        at - this.since < 120
      ) {
        this.lastTeleport = at;
        this.cinematic(at, 360);
        return {
          ...result(),
          teleport: {
            x: target.x + (target.x >= self.x ? 105 : -105),
            y: self.y,
          },
        };
      }
      return result(target);
    }
    if (this.lastKnown && at - this.lastNotice < 2800) {
      this.set(seen ? "suspicious" : heard ? "investigate" : "search", at);
      return result(seen ? undefined : this.lastKnown);
    }
    if (config.patrol > 0) {
      this.set("patrol", at);
      return result({
        x: this.origin.x + Math.sin(at / 950) * config.patrol,
        y: this.origin.y,
      });
    }
    this.set("idle", at);
    return result();
  }
}

export function insideZone(
  p: Point,
  zone: { x: number; y: number; width: number; height: number },
) {
  return (
    Math.abs(p.x - zone.x) <= zone.width / 2 &&
    Math.abs(p.y - zone.y) <= zone.height / 2
  );
}
