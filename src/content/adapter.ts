import { catalog as registry } from "../live/releases";
import tracks from "./music.json";
import type { DocumentLevel, Entity } from "./types";
import type { Level, Enemy, EntityKind } from "../core/model";
import type { Placement } from "../actors/roster";
import type { LevelAudio } from "../audio/content";
export const music = (id: string) =>
  (tracks as unknown as Record<string, LevelAudio>)[id];
export function adapt(d: DocumentLevel, manifest = registry): Level {
  const of = (kind: string) => d.entities.filter((e) => e.kind === kind);
  const enemy = (e: Entity): Enemy => ({
    ...e,
    kind: e.ref as Enemy["kind"],
    range: e.range ?? 0,
  });
  const boss = of("boss")[0];
  return {
    document: d,
    backdrop: manifest.assetBundles.find((b) => b.id === d.assetBundle)!
      .background,
    name: d.title,
    location: manifest.chapters.find((c) => c.id === d.chapter)!.title,
    width: d.width,
    audio: music(d.music),
    objective: {
      title: d.objectives.find((g) => !g.hidden)?.title ?? d.title,
      detail: d.description,
      count: d.goalCount,
    },
    npcs: of("npc").map((e) => ({
      entityId: e.id,
      health: e.health,
      finalForm: e.ref === "hod" && d.mechanics.includes("hod-arena"),
      id: e.ref as Placement["id"],
      x: e.x,
      temper: e.temper,
    })),
    items: of("item"),
    props: d.entities
      .filter((e) =>
        [
          "desk",
          "chair",
          "box",
          "locker",
          "door",
          "moving",
          "breakable",
          "falling",
          "bounce",
          "wall",
          "tile",
        ].includes(e.kind),
      )
      .map((e) => ({
        ...e,
        kind: (e.kind === "tile" ? "wall" : e.kind) as EntityKind,
      })),
    enemies: of("enemy").map(enemy),
    boss: boss
      ? { ...enemy(boss), kind: "bell", health: boss.health ?? 3 }
      : undefined,
    puzzle: d.puzzle,
    checkpoint: of("checkpoint")[0],
    exit: { ...of("exit")[0], requires: d.goalCount },
    triggers: [],
  };
}
