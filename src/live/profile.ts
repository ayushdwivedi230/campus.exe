import { read, write } from "../core/storage";
import { releases } from "./releases";

export type PlayEvent = {
  kind: "clear" | "death" | "secret" | "defeat" | "comedy" | "story";
  level: string;
  id?: string;
  deaths?: number;
};
type Achievement = {
  id: string;
  name: string;
  hint: string;
  test: (event: PlayEvent, profile: Profile) => boolean;
};
type Profile = {
  version: 1;
  coins: number;
  clears: string[];
  secrets: string[];
  achievements: string[];
  achievementNames?: Record<string, string>;
  owned: string[];
  equipped: Record<string, string>;
};
export const profile = () =>
  read<Profile>("player-profile", {
    version: 1,
    coins: 0,
    clears: [],
    secrets: [],
    achievements: [],
    owned: [],
    equipped: {},
  });
const on = (kind: PlayEvent["kind"], match: string) => (e: PlayEvent) =>
  e.kind === kind && (e.level === match || e.id === match);
export const achievements: Achievement[] = [
  {
    id: "backbencher",
    name: "Professional Backbencher",
    hint: "Clear three different levels",
    test: (e, p) => e.kind === "clear" && p.clears.length >= 3,
  },
  {
    id: "samosa",
    name: "Samosa Survivor",
    hint: "Clear Canteen Royale",
    test: on("clear", "canteen-royale"),
  },
  {
    id: "problem",
    name: "Principal’s Favourite Problem",
    hint: "Escape Principal Supreme",
    test: on("clear", "principal-supreme"),
  },
  {
    id: "comeback",
    name: "Academic Comeback",
    hint: "Clear a level after at least three deaths",
    test: (e) => e.kind === "clear" && (e.deaths ?? 0) >= 3,
  },
  {
    id: "moye",
    name: "Moye Moye Specialist",
    hint: "Get called out by System Review",
    test: on("comedy", "system-review"),
  },
  {
    id: "ghost",
    name: "Bhoot Bhi Pareshan Hai",
    hint: "Clear the Attendance Portal",
    test: on("clear", "the-attendance-portal"),
  },
  {
    id: "aura",
    name: "Zero Aura",
    hint: "Get roasted by Coming Back Later",
    test: on("comedy", "come-back-later"),
  },
  {
    id: "delulu",
    name: "Delulu Champion",
    hint: "Find three distinct secrets",
    test: (e, p) => e.kind === "secret" && p.secrets.length >= 3,
  },
  {
    id: "jobless",
    name: "Certified Berozgaar",
    hint: "Clear ten different levels",
    test: (e, p) => e.kind === "clear" && p.clears.length >= 10,
  },
  {
    id: "zombie",
    name: "Homework Zombie Hunter",
    hint: "Clear Homework Zombies",
    test: on("clear", "homework-zombies"),
  },
  {
    id: "first",
    name: "First Attempt Legend",
    hint: "Clear a level without a death during the run",
    test: (e) => e.kind === "clear" && e.deaths === 0,
  },
  {
    id: "casualty",
    name: "Tutorial Casualty",
    hint: "Fall in Late Again or Roll Call",
    test: (e) =>
      e.kind === "death" && ["late-again", "roll-call"].includes(e.level),
  },
  {
    id: "hostel",
    name: "Hostel Survivor",
    hint: "Clear Hostel After Midnight",
    test: on("clear", "hostel-after-midnight"),
  },
  {
    id: "bro",
    name: "Bro.exe Betrayal Victim",
    hint: "Experience Bro.exe’s betrayal",
    test: (e) =>
      e.kind === "story" &&
      e.level === "bro-exe-betrayal-arc" &&
      e.id === "oops",
  },
  {
    id: "router",
    name: "Unplugged the Principal",
    hint: "Escape the Wi-Fi Router",
    test: on("clear", "principal-inside-the-wi-fi-router"),
  },
];
export function achievementRegistry(): Achievement[] {
  const packEntries = releases().flatMap((r) =>
    (r.achievements ?? []).map((entry) => ({
      ...entry,
      test: (e: PlayEvent) => e.level === entry.level && e.kind === entry.event,
    })),
  );
  return [...achievements, ...packEntries];
}
export function applyEvent(p: Profile, e: PlayEvent): Profile {
  const next = { ...p };
  if (e.kind === "clear" && !p.clears.includes(e.level)) {
    next.clears = [...p.clears, e.level];
    next.coins += 15;
  }
  if (
    e.kind === "secret" &&
    e.id &&
    !p.secrets.includes(e.level + "/" + e.id)
  ) {
    next.secrets = [...p.secrets, e.level + "/" + e.id];
    next.coins += 5;
  }
  const earned = achievementRegistry().filter(
    (a) => !p.achievements.includes(a.id) && a.test(e, next),
  );
  next.achievements = [...p.achievements, ...earned.map((a) => a.id)];
  next.achievementNames = {
    ...p.achievementNames,
    ...Object.fromEntries(earned.map((a) => [a.id, a.name])),
  };
  next.coins += earned.length * 10;
  return next;
}
export function playEvent(e: PlayEvent) {
  if (
    ["playtest", "releasePreview"].some((key) =>
      new URLSearchParams(location.search).has(key),
    )
  )
    return;
  const current = profile();
  const next = applyEvent(current, e);
  if (current.coins !== next.coins) write("player-profile", next);
}

export const cosmetics = [
  { id: "chilli", slot: "glasses", name: "Chilli Tint", icon: "🕶", cost: 10 },
  { id: "antenna", slot: "cap", name: "Wi-Fi Antenna", icon: "📡", cost: 15 },
  {
    id: "holy",
    slot: "accessory",
    name: "Emergency Samosa",
    icon: "🥟",
    cost: 20,
  },
  {
    id: "ghost-sheet",
    slot: "outfit",
    name: "Ghost Sheet",
    icon: "👻",
    cost: 25,
  },
  {
    id: "festival",
    slot: "outfit",
    name: "Festival Lights",
    icon: "🏮",
    cost: 25,
  },
  {
    id: "confetti",
    slot: "victory",
    name: "Confetti Detention",
    icon: "🎉",
    cost: 20,
  },
  { id: "shrug", slot: "emote", name: "Absolutely Fine", icon: "🤷", cost: 10 },
];
export function equip(id: string) {
  const item = cosmetics.find((c) => c.id === id);
  if (!item) return profile();
  const p = profile();
  if (!p.owned.includes(id)) {
    if (p.coins < item.cost) return p;
    p.coins -= item.cost;
    p.owned.push(id);
  }
  if (p.equipped[item.slot] === id) delete p.equipped[item.slot];
  else p.equipped[item.slot] = id;
  write("player-profile", p);
  return p;
}
