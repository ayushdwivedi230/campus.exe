export const categories = [
  "popup",
  "npc",
  "environment",
  "power",
  "debuff",
  "notification",
  "jumpscare",
  "challenge",
  "easter-egg",
  "dialogue",
  "objective",
  "fourth-wall",
] as const;
export const effects = [
  "notice",
  "cover",
  "boost",
  "slow",
  "gravity",
  "platform",
  "awkward",
  "scare",
  "challenge",
  "spotlight",
] as const;
export type Humor = "clean" | "hostel" | "streamer";
export interface ComedyLine {
  clean: string;
  hostel?: string;
  streamer?: string;
}
export interface ComedyContext {
  level: string;
  chapter: string;
  objective: string;
  difficulty: string;
  progress: number;
  health: number;
  attendance?: number;
  failures: number;
  idle: number;
  enemyDistance: number;
  humor: Humor;
  jumpscares: "full" | "soft" | "off";
  reduced: boolean;
  busy: boolean;
}
export interface Conditions {
  levels?: string[];
  chapters?: string[];
  objectives?: string[];
  difficulties?: string[];
  minProgress?: number;
  maxProgress?: number;
  maxHealth?: number;
  maxAttendance?: number;
  minFailures?: number;
  minIdle?: number;
  minEnemyDistance?: number;
  profiles?: Humor[];
  fullEffects?: boolean;
}
export interface ComedyEvent {
  id: string;
  title: string;
  category: (typeof categories)[number];
  effect: (typeof effects)[number];
  line: string;
  speaker?: string;
  portrait?: string;
  entrance?: "left" | "right" | "hud";
  weight: number;
  priority: number;
  cooldown: number;
  duration: number;
  group: string;
  travel?: number;
  stake?: number;
  once?: "level" | "session";
  probability?: number;
  authored?: boolean;
  when?: Conditions;
}
export interface ComedyPack {
  version: 1;
  id: string;
  dialogue: Record<string, ComedyLine>;
  events: ComedyEvent[];
}
export interface ComedyCue {
  title: string;
  text: string;
  speaker?: string;
  portrait?: string;
  entrance?: ComedyEvent["entrance"];
  effect: ComedyEvent["effect"];
  mode: "full" | "soft" | "off";
  prompt?: string;
}

export function resolveLine(line: ComedyLine, profile: Humor) {
  return profile === "hostel"
    ? (line.hostel ?? line.clean)
    : profile === "streamer"
      ? (line.streamer ?? line.clean)
      : line.clean;
}

export function matches(c: ComedyContext, w: Conditions = {}) {
  return (
    (!w.levels || w.levels.includes(c.level)) &&
    (!w.chapters || w.chapters.includes(c.chapter)) &&
    (!w.objectives || w.objectives.includes(c.objective)) &&
    (!w.difficulties || w.difficulties.includes(c.difficulty)) &&
    (!w.profiles || w.profiles.includes(c.humor)) &&
    (!w.fullEffects || (!c.reduced && c.jumpscares === "full")) &&
    c.progress >= (w.minProgress ?? 0) &&
    c.progress <= (w.maxProgress ?? 100) &&
    c.health <= (w.maxHealth ?? Infinity) &&
    (w.maxAttendance === undefined ||
      (c.attendance !== undefined && c.attendance <= w.maxAttendance)) &&
    c.failures >= (w.minFailures ?? 0) &&
    c.idle >= (w.minIdle ?? 0) &&
    c.enemyDistance >= (w.minEnemyDistance ?? 0)
  );
}

export class ComedyScheduler {
  private randomState: number;
  private recent: string[] = [];
  private played = new Map<string, number>();
  private groups = new Map<string, number>();
  private ready = 17000;
  constructor(
    private events: ComedyEvent[],
    seed: number,
    private session = new Set<string>(),
  ) {
    this.randomState = seed >>> 0;
  }
  private random() {
    this.randomState =
      (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
    return this.randomState / 4294967296;
  }
  protect(time: number, delay = 10000) {
    this.ready = Math.max(this.ready, time + delay);
  }
  eligible(time: number, event: ComedyEvent, context: ComedyContext) {
    return (
      !context.busy &&
      !this.recent.includes(event.id) &&
      !(event.once === "session" && this.session.has(event.id)) &&
      !(event.once === "level" && this.played.has(event.id)) &&
      time - (this.played.get(event.id) ?? -Infinity) >= event.cooldown &&
      time >= (this.groups.get(event.group) ?? 0) &&
      matches(context, event.when) &&
      (context.health > 1 || !["gravity", "slow"].includes(event.effect))
    );
  }
  play(time: number, event: ComedyEvent) {
    this.played.set(event.id, time);
    if (event.once === "session") this.session.add(event.id);
    this.groups.set(event.group, time + 26000);
    this.recent = [event.id, ...this.recent].slice(0, 5);
    this.ready = time + event.duration + 17000 + this.random() * 9500;
    return event;
  }
  pick(time: number, context: ComedyContext, enabled = true) {
    if (!enabled || context.busy || time < this.ready) return;
    this.ready = time + 1500;
    const available = this.events.filter(
      (e) =>
        !e.authored &&
        this.eligible(time, e, context) &&
        (e.probability === undefined || this.random() < e.probability),
    );
    const highest = Math.max(...available.map((e) => e.priority));
    const pool = available.filter((e) => e.priority === highest);
    let roll = this.random() * pool.reduce((sum, e) => sum + e.weight, 0);
    const event = pool.find((e) => (roll -= e.weight) < 0);
    if (event) {
      const result = this.play(time, event);
      if (context.difficulty === "hard") this.protect(time, 35000);
      return result;
    }
  }
}
