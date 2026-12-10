import Ajv from "ajv";
import schema from "./pack.schema.json";
import type { ComedyPack } from "./model";
import registry from "../registry.json";

const check = new Ajv({ allErrors: true }).compile<ComedyPack>(schema);
export function packProblems(input: unknown) {
  if (!check(input))
    return (check.errors ?? []).map((e) => e.instancePath + " " + e.message);
  const seen = new Set<string>(),
    errors: string[] = [];
  for (const event of input.events) {
    if (seen.has(event.id)) errors.push("Duplicate event " + event.id);
    seen.add(event.id);
    if (!Object.hasOwn(input.dialogue, event.line))
      errors.push("Missing dialogue for " + event.id);
    if (event.effect === "scare" && !event.portrait)
      errors.push("Scare needs a portrait: " + event.id);
    const c = event.when;
    if ((c?.minProgress ?? 0) > (c?.maxProgress ?? 100))
      errors.push("Invalid progress range: " + event.id);
    for (const chapter of c?.chapters ?? [])
      if (!registry.chapters.some((v) => v.id === chapter))
        errors.push("Unknown chapter: " + chapter);
    for (const level of c?.levels ?? [])
      if (!registry.levels.some((v) => v.id === level))
        errors.push("Unknown level: " + level);
  }
  return errors;
}
export const packs = Object.values(
  import.meta.glob("./packs/*.json", { eager: true, import: "default" }),
) as ComedyPack[];
export const comedyEvents = packs.flatMap((pack) =>
  pack.events.map((event) => ({ event, line: pack.dialogue[event.line] })),
);
export function comedyProblems() {
  const errors = packs.flatMap((pack) => packProblems(pack)),
    ids = new Set<string>();
  for (const { event } of comedyEvents) {
    if (ids.has(event.id))
      errors.push("Duplicate event across packs: " + event.id);
    ids.add(event.id);
  }
  return errors;
}
