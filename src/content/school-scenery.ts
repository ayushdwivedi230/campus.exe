import type Phaser from "phaser";
import type { DocumentLevel } from "./types";

type Room = { name: string; colors: number[]; fixtures: string[] };
const rooms: Record<string, Room> = {
  "night-street": {
    name: "LOW BATTERY LANE",
    colors: [0x24213d, 0x403651, 0xe6b984],
    fixtures: ["CHARGER", "NIGHT BUS", "PHONE REPAIR"],
  },
  "digital-feed": {
    name: "THE ENDLESS FEED",
    colors: [0x2d1c49, 0x543568, 0xfd9be5],
    fixtures: ["REFRESH", "ALERT", "HOME"],
  },
  "family-hall": {
    name: "FAMILY HALL",
    colors: [0x642944, 0x815464, 0xf8d275],
    fixtures: ["SNACKS", "SMILE", "BALCONY"],
  },
  "rest-dimension": {
    name: "FIVE MORE MINUTES",
    colors: [0x222946, 0x465173, 0x9ab4ed],
    fixtures: ["REST", "LATER", "REPEAT"],
  },
  "moon-corridor": {
    name: "LUNAR ASSEMBLY",
    colors: [0x192741, 0x49536e, 0xcad5ef],
    fixtures: ["0.75 G", "BELL", "MOON"],
  },
  "machine-room": {
    name: "EMERGENCY MACHINE ROOM",
    colors: [0x27383a, 0x4b5e50, 0xf3c27b],
    fixtures: ["ENABLE", "HELP", "RESET"],
  },
  "clock-corridor": {
    name: "08:00 AM AGAIN",
    colors: [0x44264e, 0x706080, 0xecc286],
    fixtures: ["08:00", "ROLL CALL", "08:00"],
  },
  "system-core": {
    name: "REALITY CONTROL SYSTEM",
    colors: [0x211b3a, 0x3f3257, 0x8dead0],
    fixtures: ["ATTENDANCE", "DEADLINES", "SYSTEM RULES"],
  },
  "college-quad": {
    name: "COLLEGE QUAD",
    colors: [0x264659, 0x567470, 0xf4d09a],
    fixtures: ["FRESHERS", "HOD OFFICE", "ORIENTATION"],
  },
  "lecture-hall": {
    name: "LECTURE HALL",
    colors: [0x252d49, 0x53617d, 0x9aeacc],
    fixtures: ["75%", "VIVA IN PROGRESS", "NO ABSENCES"],
  },
  "college-canteen": {
    name: "CANTEEN ROYALE",
    colors: [0x57334c, 0x995344, 0xffca7a],
    fixtures: ["CHAI", "LAST SAMOSA", "NO CREDIT"],
  },
  "print-lab": {
    name: "PRINT LAB",
    colors: [0x2f3553, 0x625777, 0x9fbcf0],
    fixtures: ["PDF ERROR", "PRINT QUEUE", "DEADLINE"],
  },
  "project-lab": {
    name: "PROJECT LAB",
    colors: [0x234550, 0x526973, 0xeec788],
    fixtures: ["USB FOUND", "GROUP WORK", "PENDING"],
  },
  hostel: {
    name: "HOSTEL · 00:01",
    colors: [0x22253d, 0x494561, 0xc8a5ff],
    fixtures: ["ROOM 11", "NO KETTLES", "LIGHTS OUT"],
  },
  "register-dimension": {
    name: "ATTENDANCE PORTAL",
    colors: [0x33254d, 0x47476e, 0x87f6d9],
    fixtures: ["37.50%", "67.50%", "ACCESS DENIED"],
  },
  "marks-vault": {
    name: "INTERNAL MARKS VAULT",
    colors: [0x4d2a48, 0x75465b, 0xff9672],
    fixtures: ["MARKS FALLING", "RECOUNT", "CAUTION"],
  },
  "hod-arena": {
    name: "INTERNAL FINAL FORM",
    colors: [0x432648, 0x71425e, 0xffc991],
    fixtures: ["STAMP", "MARK SHEET", "REGISTER"],
  },
  bedroom: {
    name: "7:59 AM",
    colors: [0x202442, 0x504569, 0xff9366],
    fixtures: ["ALARM", "12 MISSED", "SCHOOL BUS"],
  },
  entrance: {
    name: "CAMPUS GATE",
    colors: [0x384966, 0x596782, 0xffd088],
    fixtures: ["ROLL CALL", "STUDENT ENTRY", "GATE CLOSED"],
  },
  classroom: {
    name: "CLASSROOM",
    colors: [0x314b51, 0x536c60, 0xffda8d],
    fixtures: ["NO PHONES", "TODAY'S LESSON", "QUIET PLEASE"],
  },
  library: {
    name: "LIBRARY",
    colors: [0x433148, 0x645064, 0xedba77],
    fixtures: ["OVERDUE", "RETURN BOOKS", "DEAD SILENCE"],
  },
  corridor: {
    name: "CORRIDOR 404",
    colors: [0x293258, 0x52527d, 0x9be9e0],
    fixtures: ["403", "404", "405"],
  },
  playground: {
    name: "SPORTS GROUND",
    colors: [0x375c7e, 0x577e67, 0xffd778],
    fixtures: ["LAP ONE", "NO SHORTCUTS", "FINISH"],
  },
  "staff-room": {
    name: "STAFF ROOM",
    colors: [0x314852, 0x675959, 0xf1b481],
    fixtures: ["CHAI", "STAFF ONLY", "COPIER"],
  },
  "principal-office": {
    name: "PRINCIPAL'S OFFICE",
    colors: [0x442a42, 0x755169, 0xfd997b],
    fixtures: ["DETENTION", "DISCIPLINE", "BELL CONTROL"],
  },
};

export function chapterTexture(level?: DocumentLevel) {
  const tags = level?.mechanics ?? [];
  return (
    "field-" +
    (tags.includes("reality-story")
      ? "reality"
      : tags.includes("life-story")
        ? "life"
        : tags.includes("college-story") || level?.theme === "canteen"
          ? "college"
          : "school")
  );
}
export function schoolScenery(scene: Phaser.Scene, level: DocumentLevel) {
  if (!level.mechanics.some((m) => m.endsWith("-story"))) return;
  const kind =
    level.mechanics.find((key) => Object.hasOwn(rooms, key)) ?? "entrance";
  const section = (key: string, left: number, right: number) => {
    const room = rooms[key],
      [sky, wall, accent] = room.colors;
    const backdrop = scene.add.graphics().setDepth(-4);
    backdrop.fillStyle(sky, 0.94).fillRect(left, 0, right - left, 342);
    backdrop.fillStyle(wall).fillRect(left, 193, right - left, 148);
    backdrop.fillStyle(sky).fillRect(left, 339, right - left, 61);
    backdrop.lineStyle(3, accent, 0.5).lineBetween(left, 339, right, 339);
    for (let x = left + 30, n = 0; x + 165 < right; x += 225, n++) {
      const outside = ["playground", "entrance", "college-quad"].includes(key);
      backdrop.fillStyle(0x161b30).fillRoundedRect(x, 103, 153, 113, 9);
      backdrop.fillStyle(accent, 0.24).fillRect(x + 6, 110, 141, 96);
      if (outside) {
        backdrop
          .fillStyle(0x6d987d)
          .fillTriangle(x + 6, 206, x + 85, 135, x + 147, 206);
        backdrop.fillStyle(accent).fillCircle(x + 116, 133, 12);
      } else if (
        ["library", "corridor", "register-dimension", "marks-vault"].includes(
          key,
        )
      ) {
        for (let j = 0; j < 8; j++)
          backdrop
            .fillStyle(j % 2 ? accent : sky, 0.7)
            .fillRect(x + 12 + j * 16, 128 + (j % 3) * 7, 11, 77 - (j % 3) * 7);
      }
      backdrop.lineStyle(4, sky).lineBetween(x + 76, 108, x + 76, 208);
      scene.add
        .text(x + 76, 228, room.fixtures[n % room.fixtures.length], {
          fontFamily: "monospace",
          fontSize: "11px",
          color: "#fff0cd",
          backgroundColor: "#252134",
          padding: { x: 6, y: 4 },
        })
        .setOrigin(0.5)
        .setDepth(-3);
      const light = scene.add
        .rectangle(x + 76, 80, 96, 7, accent, 0.72)
        .setDepth(-3);
      if (n % 3 === 0)
        scene.tweens.add({
          targets: light,
          onUpdate: () => {
            if (scene.registry.get("reduceFlashes")?.()) light.setAlpha(0.65);
          },
          alpha: 0.25,
          duration: 1050,
          yoyo: true,
          repeat: -1,
          delay: n * 110,
        });
    }
    scene.add
      .text(left + 55, 40, room.name, {
        fontFamily: "monospace",
        fontSize: "23px",
        fontStyle: "bold",
        color: "#fff3d9",
      })
      .setDepth(-3);
  };
  if (level.id === "late-again") {
    section("bedroom", 0, 385);
    section("entrance", 385, 1030);
    section("playground", 1030, 1870);
    section("classroom", 1870, level.width);
    for (const [x, title, color] of [
      [940, "GATE CHECK", 0xffd088],
      [1940, "ASSEMBLY → CLASS", 0x9aeacc],
    ] as const) {
      const arch = scene.add.graphics().setDepth(-2);
      arch.lineStyle(10, color, 0.78)
        .strokeRoundedRect(x - 48, 86, 96, 246, 16)
        .lineStyle(3, 0xfff0cd, 0.35).lineBetween(x - 41, 94, x + 41, 94);
      scene.add.text(x, 62, title, {
        fontFamily: "monospace", fontSize: "13px", fontStyle: "bold",
        color: "#fff0cd", backgroundColor: "#252134", padding: { x: 7, y: 5 },
      }).setOrigin(0.5).setDepth(-1);
    }
  } else if (kind === "entrance") {
    section("bedroom", 0, 385);
    section("entrance", 385, level.width);
  } else section(kind, 0, level.width);
  if (kind === "system-core") {
    for (const x of [600, 1200, 1800, 2400, 2770]) {
      const screen = scene.add.graphics().setDepth(-2);
      screen
        .fillStyle(0x20182c)
        .fillRoundedRect(x - 112, 50, 224, 155, 12)
        .lineStyle(4, 0x8269a9)
        .strokeRoundedRect(x - 112, 50, 224, 155, 12)
        .fillStyle(0x385a54)
        .fillRoundedRect(x - 96, 64, 192, 112, 8)
        .fillStyle(0x8dead0)
        .fillCircle(x - 42, 105, 12)
        .fillCircle(x + 42, 105, 12)
        .fillRect(x - 51, 143, 102, 7)
        .fillRect(x - 36, 197, 72, 13);
      scene.add
        .text(x, 190, "SYSTEM  /  " + Math.min(4, Math.floor(x / 600)), {
          fontFamily: "monospace",
          color: "#fae6ad",
        })
        .setOrigin(0.5)
        .setDepth(-1);
    }
  }
}
