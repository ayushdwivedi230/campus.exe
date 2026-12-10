import type { DocumentLevel, Entity, Kind } from "./types";
import schema from "./level.schema.json";
export const kinds = schema.properties.entities.items.properties.kind
  .enum as Kind[];
export const goalTypes =
  schema.properties.objectives.items.properties.type.enum;
export const templates = [
  "platforming",
  "stealth",
  "chase",
  "puzzle",
  "resource-survival",
  "combat",
  "boss-encounter",
  "dialogue-challenge",
  "cinematic-introduction",
  "mixed-mechanic",
];
export function piece(
  kind: Kind,
  x: number,
  y: number,
  id: string = kind,
): Entity {
  const [width, height] = (
    {
      desk: [110, 22],
      wall: [36, 80],
      tile: [80, 16],
      region: [120, 160],
      secret: [100, 100],
      locker: [45, 82],
      switch: [70, 80],
      moving: [100, 20],
      breakable: [90, 16],
    } as Record<string, number[]>
  )[kind] ?? [36, 40];
  return {
    id,
    kind,
    x,
    y,
    width,
    height,
    ...(kind === "npc"
      ? { ref: "bro" }
      : kind === "enemy"
        ? { ref: "paper", range: 35 }
        : kind === "boss"
          ? { ref: "bell", health: 3, range: 80 }
          : {}),
  };
}
export function template(mode: string): DocumentLevel {
  const d: DocumentLevel = {
    id: "new-" + mode,
    version: "1.0.0",
    chapter: "after-class",
    title: "Untitled " + mode,
    description: "Complete the objective and ring the exit bell.",
    difficulty: "easy",
    theme: "campus",
    width: 1120,
    height: 400,
    camera: { x: 0, y: 0, width: 1120, height: 400 },
    entities: [
      piece("spawn", 120, 300, "start"),
      piece("exit", 1040, 300),
      piece("checkpoint", 720, 300, "save"),
    ],
    objectives: [
      {
        id: "main",
        type: "reach",
        target: "exit",
        title: "Reach the exit bell",
      },
    ],
    completion: ["main"],
    events: [],
    dialoguePack: "campus-lines",
    eventPack: "standard",
    assetBundle: "campus",
    music: "campus",
    seed: 123,
    parTime: 60,
    rewards: [],
    prerequisites: [],
    mechanics: [mode],
    goalCount: 0,
  };
  const add = (kind: Kind, x: number, y: number, id?: string) =>
    d.entities.push(piece(kind, x, y, id));
  switch (mode) {
    case "stealth":
      add("locker", 350, 300);
      add("enemy", 490, 292);
      Object.assign(d.objectives[0], {
        type: "undetected",
        title: "Reach the exit unseen",
      });
      break;
    case "chase":
      add("enemy", 220, 290);
      d.events.push({
        id: "pursuit",
        when: "timer",
        value: 1,
        actions: [{ type: "chase", target: "enemy" }],
      });
      break;
    case "puzzle":
      add("box", 340, 318);
      d.puzzle = { plate: 490, gate: 570 };
      d.objectives = [
        { id: "main", type: "puzzle", title: "Place the box on the plate" },
      ];
      break;
    case "resource-survival":
      d.objectives = [
        {
          id: "main",
          type: "survive",
          title: "Survive ten seconds",
          count: 10,
        },
        {
          id: "charge",
          type: "resource",
          title: "Keep half your charge",
          count: 1,
          threshold: 50,
          after: ["main"],
        },
      ];
      d.completion = ["charge"];
      break;
    case "combat":
      add("enemy", 490, 298);
      d.events.push({
        id: "win",
        when: "defeat",
        target: "enemy",
        actions: [{ type: "objective", target: "main" }],
      });
      d.objectives = [
        { id: "main", type: "retrieve", title: "Defeat the paper monster" },
      ];
      break;
    case "boss-encounter":
      add("boss", 760, 287);
      d.objectives = [
        { id: "main", type: "boss", target: "boss", title: "Silence the bell" },
      ];
      break;
    case "dialogue-challenge":
      add("npc", 460, 302);
      d.objectives = [
        { id: "main", type: "dialogue", title: "Speak with Bro.exe" },
      ];
      break;
    case "cinematic-introduction":
      d.events.push({
        id: "intro",
        when: "timer",
        value: 1,
        actions: [
          {
            type: "cinematic",
            text: "The corridor falls silent.",
            x: 530,
            y: 220,
          },
        ],
      });
      break;
    default:
      add("desk", 410, 296);
      add("item", 410, 250);
      d.goalCount = 1;
      d.objectives = [
        {
          id: "main",
          type: "collect",
          count: 1,
          title: "Collect the late pass",
        },
      ];
      if (mode === "mixed-mechanic") add("enemy", 690, 296);
  }
  return d;
}
