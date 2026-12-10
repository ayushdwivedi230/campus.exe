import type { Tuning, Temper } from "./brain";
import type { VoiceId } from "../audio/content";

export type Skill =
  | "none"
  | "chalk"
  | "whistle"
  | "bell"
  | "steal"
  | "slow"
  | "mimic"
  | "slam"
  | "prank";
export interface Choice {
  label: string;
  reply: string;
  flag?: string;
  trust?: number;
  temper?: Temper;
  voice?: VoiceId;
}
export interface Conversation {
  text: string;
  choices: Choice[];
  once?: boolean;
  voice?: VoiceId;
}
export interface Character {
  name: string;
  art: string;
  tuning: Tuning;
  skill: Skill;
  speed: number;
  motion: "ground" | "float" | "mimic";
  height: number;
  conversation?: Conversation;
}
const tuning = (temper: Temper, patrol = 90, reach = 61): Tuning => ({
  temper,
  patrol,
  reach,
  windup: 480,
  recovery: 680,
  perception: { sight: 245, cone: Math.PI * 1.45, hearing: 275, vertical: 125 },
});
function actor(
  name: string,
  art: string,
  temper: Temper,
  skill: Skill,
  options: Partial<Character> = {},
): Character {
  return {
    name,
    art,
    skill,
    tuning: tuning(temper, temper === "friendly" ? 0 : 90),
    speed: 0.105,
    motion: "ground",
    height: 74,
    ...options,
  };
}
export const roster = {
  backbencher: actor("The Backbencher", "backbencher", "neutral", "none", {
    tuning: tuning("neutral", 0),
  }),
  ghost: actor("Attendance Ghost", "attendance-ghost", "hostile", "none", {
    motion: "float",
    speed: 0.125,
    tuning: {
      ...tuning("hostile"),
      teleport: { range: 195, cooldown: 6800 },
      perception: {
        sight: 310,
        cone: Math.PI * 2,
        hearing: 310,
        vertical: 165,
        phase: true,
      },
    },
    conversation: {
      text: "Bhai, degree lene aaya hai ya campus tour pe?",
      once: true,
      choices: [
        {
          label: "Offer to compare attendance",
          reply: "Fine. We’ll get to seventy-five together.",
          flag: "ghost-allied",
          trust: 2,
          temper: "friendly",
        },
        {
          label: "Tell him to check the register",
          reply: "Oh, I will. Start running.",
        },
      ],
    },
  }),
  professor: actor("Professor Teleport", "professor", "hostile", "chalk", {
    tuning: {
      ...tuning("hostile", 80, 155),
      teleport: { range: 175, cooldown: 7500 },
    },
    conversation: {
      text: "Pop quiz. What comes after chapter two?",
      voice: "preview-professor",
      choices: [
        {
          label: "Chapter three",
          reply: "Correct. You may pass.",
          flag: "quiz-passed",
          trust: 1,
          temper: "neutral",
        },
        {
          label: "A supplementary exam?",
          reply: "That depends on your next answer.",
          trust: -1,
        },
      ],
    },
  }),
  deadline: actor("Deadline Clock", "assignment", "hostile", "slow", {
    speed: 0.085,
    height: 57,
    motion: "float",
    tuning: tuning("hostile", 65, 76),
  }),
  hod: actor("Head of Department", "principal", "hostile", "bell", {
    speed: 0.115,
    height: 90,
    tuning: tuning("hostile", 125, 110),
  }),
  principal: actor("Principal Supreme", "principal", "hostile", "bell", {
    height: 98,
    tuning: { ...tuning("hostile", 115, 108), windup: 820 },
    conversation: {
      text: "The bell obeys me. Do you?",
      voice: "boss-enter",
      choices: [
        {
          label: "Ask for permission",
          reply: "One corridor. No sprinting.",
          flag: "principal-permission",
          trust: 1,
          temper: "neutral",
        },
      ],
    },
  }),
  bro: actor("Bro.exe", "bro-exe", "friendly", "prank", {
    conversation: {
      text: "Trust my shortcut. I saw it in a reel.",
      voice: "desk-bro",
      choices: [
        {
          label: "Help me find a shortcut",
          reply: "I’ll draw their attention. Probably.",
          flag: "bro-distraction",
          trust: 2,
          voice: "save-bro",
        },
        {
          label: "Tell him to leave the desk alone",
          reply: "Too late. In my defense, it looked sturdy.",
          flag: "bro-prank",
          trust: -1,
          voice: "desk-reply",
        },
      ],
    },
  }),
  topper: actor("The Topper", "topper", "neutral", "none", {
    conversation: {
      text: "I revised the timetable. Twice.",
      voice: "preview-topper",
      choices: [
        {
          label: "Ask to borrow notes",
          reply: "You can have chapter one. Return it alphabetized.",
          flag: "borrowed-notes",
          trust: 1,
        },
        {
          label: "Challenge their score",
          reply: "Bring a pencil. And an eraser for your confidence.",
          trust: -1,
        },
      ],
    },
  }),
  pt: actor("PT Sir", "pt-sir", "hostile", "whistle", {
    speed: 0.2,
    height: 97,
    tuning: tuning("hostile", 135, 125),
  }),
  samosa: actor("Samosa Goblin", "samosa-goblin", "hostile", "steal", {
    speed: 0.18,
    height: 63,
    tuning: tuning("hostile", 80, 55),
  }),
  mom: actor("Mom Bot 3000", "mom-bot", "hostile", "slam", {
    height: 120,
    tuning: {
      ...tuning("hostile", 0, 130),
      perception: {
        sight: 210,
        cone: Math.PI * 2,
        hearing: 360,
        vertical: 100,
      },
    },
  }),
  zombie: actor("Homework Zombie", "topper", "hostile", "slam", {
    speed: 0.055,
    tuning: tuning("hostile", 60, 56),
  }),
  swarm: actor("Assignment Swarm", "assignment", "hostile", "chalk", {
    motion: "float",
    height: 58,
    tuning: tuning("hostile", 100, 145),
  }),
  demon: actor(
    "Procrastination Demon",
    "procrastination-demon",
    "hostile",
    "slow",
    { speed: 0.065, tuning: tuning("hostile", 40, 112) },
  ),
  clone: actor("Overthinking Clone", "backbencher", "hostile", "mimic", {
    motion: "mimic",
    speed: 0.14,
    tuning: tuning("hostile", 75, 64),
  }),
} satisfies Record<string, Character>;
export type CharacterId = keyof typeof roster;
export interface Placement {
  health?: number;
  finalForm?: boolean;
  entityId?: string;
  id: CharacterId;
  x: number;
  temper?: Temper;
  triggerX?: number;
  attendance?: number;
  boss?: boolean;
}
