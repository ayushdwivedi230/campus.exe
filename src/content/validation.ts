import Ajv from "ajv";
import { comedyEvents } from "./comedy/packs";
import levelSchema from "./level.schema.json";
import manifestSchema from "./manifest.schema.json";
import registry from "./registry.json";
import music from "./music.json";
import type { DocumentLevel, Entity } from "./types";
const ajv = new Ajv({ allErrors: true });
const checkLevel = ajv.compile(levelSchema),
  checkRegistry = ajv.compile(manifestSchema);
export type Manifest = typeof registry;
const duplicates = (values: string[]) =>
  values.filter((v, i) => values.indexOf(v) < i);
export function manifestErrors(raw: unknown): string[] {
  if (!checkRegistry(raw)) return [ajv.errorsText(checkRegistry.errors)];
  const r = raw as Manifest,
    errors: string[] = [];
  for (const [kind, entries] of Object.entries(r))
    if (Array.isArray(entries))
      for (const id of duplicates(entries.map((e) => e.id)))
        errors.push(kind + " duplicate " + id);
  for (const c of r.chapters) {
    for (const id of [...c.unlock, ...c.dependencies])
      if (!r.chapters.some((v) => v.id === id))
        errors.push(c.id + " missing chapter " + id);
    for (const id of c.levels)
      if (!r.levels.some((l) => l.id === id && l.chapter === c.id))
        errors.push(c.id + " missing level " + id);
  }
  for (const l of r.levels)
    if (!r.chapters.some((c) => c.id === l.chapter && c.levels.includes(l.id)))
      errors.push(l.id + " broken chapter " + l.chapter);
  return errors;
}
export function problems(raw: unknown, r: Manifest = registry): string[] {
  if (!checkLevel(raw))
    return (checkLevel.errors ?? []).map(
      (e) =>
        String((raw as DocumentLevel)?.id ?? "level") +
        " " +
        e.instancePath +
        " " +
        e.message,
    );
  const l = raw as unknown as DocumentLevel,
    errors: string[] = [],
    bad = (id: string, msg: string) => errors.push(l.id + "/" + id + " " + msg);
  const ents = new Map(l.entities.map((e) => [e.id, e])),
    goals = new Map(l.objectives.map((g) => [g.id, g]));
  for (const id of duplicates([...ents.keys(), ...goals.keys()]))
    bad(id, "ambiguous ID");
  for (const group of [l.entities, l.objectives, l.events])
    for (const id of duplicates(group.map((v) => v.id)))
      bad(id, "duplicate ID");
  const pack = r.eventPacks.find((p) => p.id === l.eventPack),
    dialog = r.dialoguePacks.find((p) => p.id === l.dialoguePack);
  if (
    !pack ||
    !dialog ||
    !r.assetBundles.some((b) => b.id === l.assetBundle) ||
    !Object.hasOwn(music, l.music)
  )
    bad(l.id, "missing pack, music or asset bundle");
  if (!r.chapters.some((c) => c.id === l.chapter))
    bad(l.chapter, "unknown chapter");
  for (const ref of l.prerequisites)
    if (!r.levels.some((v) => v.id === ref)) bad(ref, "missing prerequisite");
  for (const kind of ["spawn", "exit"])
    if (l.entities.filter((e) => e.kind === kind).length !== 1)
      bad(kind, "requires exactly one " + kind);
  if (!l.entities.some((e) => e.kind === "checkpoint"))
    bad("checkpoint", "missing checkpoint");
  if (l.width > 100000 || l.height > 4000)
    bad("map", "exceeds supported map dimensions");
  for (const e of l.entities)
    if (e.width > 4096 || e.height > 4096)
      bad(e.id, "entity exceeds texture limits");
  const inside = (e: { x: number; y: number }) =>
    e.x >= 0 && e.y >= 0 && e.x <= l.width && e.y <= l.height;
  if (
    l.camera.x < 0 ||
    l.camera.y < 0 ||
    l.camera.x + l.camera.width > l.width ||
    l.camera.y + l.camera.height > l.height
  )
    bad("camera", "outside map");
  const solid = (e: Entity) => ["wall", "tile", "desk"].includes(e.kind);
  for (const e of l.entities) {
    if (!inside(e)) bad(e.id, "coordinates outside map");
    if (
      ["npc", "enemy", "boss"].includes(e.kind) &&
      !(e.kind === "boss" ? r.bosses : r.enemies).some((v) => v.id === e.ref)
    )
      bad(e.id, "invalid actor reference " + e.ref);
    if (e.kind === "npc" && e.ref === "paper")
      bad(e.id, "paper requires an enemy placement");
    if (
      e.kind === "enemy" &&
      !["ghost", "paper", "samosa"].includes(e.ref ?? "")
    )
      bad(e.id, "use NPC placement for this controller");
    if (
      ["switch", "exit", "item"].includes(e.kind) &&
      l.entities.some(
        (o) =>
          solid(o) &&
          Math.abs(e.x - o.x) + e.width / 2 < o.width / 2 &&
          Math.abs(e.y - o.y) + e.height / 2 < o.height / 2,
      )
    )
      bad(e.id, "interaction enclosed in collision layer");
    if (
      e.kind === "checkpoint" &&
      l.entities.some(
        (o) =>
          ["falling", "breakable"].includes(o.kind) &&
          Math.abs(e.x - o.x) < (e.width + o.width) / 2 &&
          Math.abs(e.y - o.y) < (e.height + o.height) / 2,
      )
    )
      bad(e.id, "checkpoint overlaps hazard");
  }
  if (l.attendance) {
    const [safe, watch, danger] = l.attendance.thresholds;
    if (!(safe > watch && watch > danger))
      bad("attendance", "thresholds must descend");
    const actor = ents.get(l.attendance.ghost);
    if (actor?.kind !== "enemy" || actor.ref !== "ghost")
      bad("attendance", "requires a ghost enemy");
    for (const zone of l.attendance.safe)
      if (
        !["region", "checkpoint", "secret"].includes(ents.get(zone)?.kind ?? "")
      )
        bad(zone, "invalid attendance safe area");
  }
  const visited = new Set<string>(),
    stack = new Set<string>();
  function visit(id: string) {
    if (stack.has(id)) {
      bad(id, "objective dependency cycle");
      return;
    }
    if (visited.has(id)) return;
    const g = goals.get(id);
    if (!g) {
      bad(id, "unknown objective");
      return;
    }
    stack.add(id);
    for (const d of [
      ...(g.after ?? []),
      ...(g.anyOf ?? []),
      ...(g.steps ?? []),
    ])
      visit(d);
    stack.delete(id);
    visited.add(id);
  }
  for (const g of l.objectives) {
    visit(g.id);
    if (g.steps && g.type !== "sequence")
      bad(g.id, "steps require a sequence objective");
    if (
      g.target &&
      !ents.has(g.target) &&
      !["resource", "dialogue", "puzzle"].includes(g.type)
    )
      bad(g.id, "unknown target " + g.target);
  }
  l.completion.forEach(visit);
  const phases = l.bossPhases ?? [];
  for (const phase of phases) {
    const goal = goals.get(phase.goal);
    if (goal?.type !== "switch")
      bad(phase.goal, "boss phase requires a switch objective");
    if (phase.warning + (phase.weakness ?? 0) >= phase.interval)
      bad(phase.goal, "warning and weakness must fit inside the cooldown");
  }
  const rules = [
    ...(pack?.events ?? []),
    ...l.events,
    ...phases.map((p, i) => ({
      id: "boss-pattern-" + i,
      when: "timer",
      actions: p.pattern,
    })),
  ] as typeof l.events;
  for (const id of duplicates(rules.map((e) => e.id)))
    bad(id, "duplicate trigger");
  for (const rule of rules) {
    const t = rule.target ?? "";
    if (
      ["enter", "interact", "collect", "defeat"].includes(rule.when) &&
      !ents.has(t)
    )
      bad(rule.id, "unknown trigger entity " + t);
    if (
      rule.when === "choice" &&
      t &&
      !/^choice-[0-3]$/.test(t) &&
      !l.entities.some((e) => e.choices?.some((_, i) => e.id + "-" + i === t))
    )
      bad(rule.id, "unknown authored choice " + t);
    if (rule.when === "objective" && !goals.has(t))
      bad(rule.id, "unknown trigger objective");
    for (const a of rule.actions) {
      const target = a.target ?? "";
      if (
        a.type === "comedy" &&
        !comedyEvents.some((e) => e.event.id === target)
      )
        bad(rule.id, "unknown comedy event " + target);
      if (
        ["spawn", "despawn", "move", "hazard", "chase", "door"].includes(
          a.type,
        ) &&
        !ents.has(target)
      )
        bad(rule.id, "unknown action target " + target);
      if (["attendance", "haunt"].includes(a.type) && !l.attendance)
        bad(rule.id, "attendance config required");
      if (a.type === "stun" && ents.get(target)?.kind !== "npc")
        bad(rule.id, "stun requires an NPC target");
      if (a.type === "objective" && !goals.has(target))
        bad(rule.id, "unknown objective " + target);
      if (
        a.type === "dialogue" &&
        !a.text &&
        !(dialog && Object.hasOwn(dialog.lines, target))
      )
        bad(rule.id, "missing dialogue " + target);
      const kind = ents.get(target)?.kind;
      if (
        ["spawn", "despawn", "teleport", "move", "hazard", "chase"].includes(
          a.type,
        ) &&
        kind &&
        [
          "spawn",
          "exit",
          "checkpoint",
          "switch",
          "secret",
          "region",
          "item",
        ].includes(kind)
      )
        bad(rule.id, "action requires an actor or physical object");
      if (a.type === "door" && !["exit", "door"].includes(kind ?? ""))
        bad(rule.id, "door action requires a door or exit");
      if (
        a.type === "hazard" &&
        !["falling", "breakable", "bounce"].includes(kind ?? "")
      )
        bad(rule.id, "invalid hazard");
      if (a.type === "chase" && kind !== "enemy")
        bad(rule.id, "chase requires an enemy");
      if (
        ["teleport", "move"].includes(a.type) &&
        !inside({ x: a.x ?? NaN, y: a.y ?? NaN })
      )
        bad(rule.id, "invalid destination");
      if (
        a.type === "animate" &&
        ![
          "idle",
          "walk",
          "run",
          "jump",
          "fall",
          "land",
          "crouch",
          "hurt",
          "defeat",
          "victory",
          "speak",
          "float",
          "slide",
          "hidden",
          "pickup",
          "throw",
          "surprised",
          "scared",
          "awkward",
          "panic",
        ].includes(a.text ?? "surprised")
      )
        bad(rule.id, "unknown animation");
      if (
        a.type === "checkpoint" &&
        target &&
        ents.get(target)?.kind !== "checkpoint"
      )
        bad(rule.id, "unknown checkpoint");
      if (a.type === "flag" && !target) bad(rule.id, "flag requires a target");
      if (
        a.type === "teleport" &&
        target &&
        target !== "player" &&
        !ents.has(target)
      )
        bad(rule.id, "unknown teleport target");
      if (a.type === "music" && !Object.hasOwn(music, target))
        bad(rule.id, "unknown music");
    }
  }
  return errors;
}
export function checked(raw: unknown, catalog = registry): DocumentLevel {
  const errors = problems(raw, catalog);
  if (errors.length) throw Error(errors.join("\n"));
  return raw as DocumentLevel;
}
export async function compatibleRemote(url: string) {
  const address = new URL(url);
  if (address.protocol !== "https:")
    throw Error("Content manifests require HTTPS");
  const res = await fetch(address, { redirect: "error", credentials: "omit" });
  if (!res.ok) throw Error("Manifest unavailable");
  const data: unknown = await res.json(),
    errors = manifestErrors(data);
  if (errors.length) throw Error(errors.join("\n"));
  return data as Manifest;
}
