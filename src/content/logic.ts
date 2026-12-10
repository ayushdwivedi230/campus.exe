import type { DocumentLevel, Operation, Rule } from "./types";
export interface Ledger {
  progress: Record<string, number>;
  fired: string[];
  flags: string[];
  seed?: number;
}
export class Script {
  progress: Record<string, number>;
  fired: Set<string>;
  flags: Set<string>;
  private seed: number;
  constructor(
    readonly doc: DocumentLevel,
    readonly run: (a: Operation) => void,
    saved?: Partial<Ledger>,
    readonly rules: Rule[] = doc.events,
  ) {
    this.progress = Object.assign(Object.create(null), saved?.progress);
    this.fired = new Set(saved?.fired);
    this.flags = new Set(saved?.flags);
    this.seed = saved?.seed ?? doc.seed;
  }
  snapshot(): Ledger {
    return {
      progress: { ...this.progress },
      fired: [...this.fired],
      flags: [...this.flags],
      seed: this.seed,
    };
  }
  done(id: string) {
    const goal = this.doc.objectives.find((g) => g.id === id);
    return (
      !!goal &&
      (this.progress[id] ?? 0) >= (goal.steps?.length ?? goal.count ?? 1)
    );
  }
  available(id: string) {
    const g = this.doc.objectives.find((v) => v.id === id);
    return (
      !!g &&
      (!g.requiresFlag || this.flags.has(g.requiresFlag)) &&
      (g.after ?? []).every((k) => this.done(k)) &&
      (!g.anyOf?.length || g.anyOf.some((k) => this.done(k)))
    );
  }
  get complete() {
    return this.doc.completion.every((id) => this.done(id));
  }
  advance(id: string, value = 1) {
    if (!this.available(id) || this.done(id)) return;
    this.progress[id] = (this.progress[id] ?? 0) + value;
    if (this.done(id)) {
      this.signal("objective", id);
      this.match("sequence", id);
    }
  }
  match(type: string, target?: string, value = 1) {
    for (const g of this.doc.objectives)
      if (
        g.type === type &&
        (!g.target || g.target === target) &&
        (!g.steps || g.steps[this.progress[g.id] ?? 0] === target)
      )
        this.advance(g.id, value);
  }
  signal(when: string, target?: string, value = 1) {
    for (const r of this.rules) {
      if (
        r.when !== when ||
        this.fired.has(r.id) ||
        (r.target && r.target !== target)
      )
        continue;
      if (when === "random") {
        this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
        if (this.seed / 4294967296 > (r.value ?? 0.5)) {
          this.fired.add(r.id);
          continue;
        }
      } else if (
        when === "resource" ? value > (r.value ?? 0) : value < (r.value ?? 0)
      )
        continue;
      if (
        when === "choice" &&
        r.actions.some(
          (a) => a.type === "objective" && !this.available(a.target!),
        )
      )
        continue;
      this.fired.add(r.id);
      for (const a of r.actions) {
        if (a.type === "objective") this.advance(a.target!, a.value ?? 1);
        else if (a.type === "flag") this.flags.add(a.target!);
        else this.run(a);
      }
    }
  }
}
