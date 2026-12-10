import { read, write } from "../core/storage";

export const audienceOptions = {
  "ghost-hud": "Summon the Attendance Ghost",
  "mom-calling": "Mom Calling",
  "samosa-tax": "Samosa Goblin",
  "monday-detected": "Change gravity briefly",
  "system-review": "Sarcastic narrator",
  "pocket-chai": "Pocket chai",
} as const;
export type AudienceAction = keyof typeof audienceOptions;
type Vote = { key: string; id: string; action: AudienceAction };
export interface AudienceAdapter {
  listen(onVote: (vote: unknown) => void): () => void;
  send(vote: Vote): void;
}
const localAdapter: AudienceAdapter = {
  listen(onVote) {
    if (!("BroadcastChannel" in globalThis)) return () => {};
    const channel = new BroadcastChannel("campus-audience-v1");
    channel.onmessage = (event) => onVote(event.data);
    return () => channel.close();
  },
  send(vote) {
    const channel = new BroadcastChannel("campus-audience-v1");
    channel.postMessage(vote);
    channel.close();
  },
};
export function audienceSession() {
  const session = read<{ key: string; expires: number } | null>(
    "audience-session",
    null,
  );
  return session && session.expires > Date.now() ? session : null;
}
export function enableAudience(enable: boolean) {
  const session = enable
    ? { key: crypto.randomUUID(), expires: Date.now() + 2 * 3600000 }
    : null;
  write("audience-session", session);
  return session;
}
export function submitVote(key: string, action: AudienceAction) {
  const storageKey = "campus.audience-seat";
  const seat = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
  sessionStorage.setItem(storageKey, seat);
  localAdapter.send({ key, action, id: seat });
}
export function acceptVotes(
  onAction: (action: AudienceAction) => void,
  adapter = localAdapter,
) {
  let nextVote = Date.now();
  let votes: Partial<Record<AudienceAction, number>> = {};
  let voters = new Set<string>();
  let ends = 0;
  let votingKey = "";
  const stop = adapter.listen((raw) => {
    const vote = raw as Partial<Vote> | null;
    const session = audienceSession();
    const now = Date.now();
    if (
      !vote ||
      !session ||
      now >= session.expires ||
      session.key !== vote.key ||
      now < nextVote ||
      typeof vote.id !== "string" ||
      vote.id.length > 64 ||
      !vote.action ||
      !Object.hasOwn(audienceOptions, vote.action) ||
      voters.has(vote.id) ||
      voters.size >= 25
    )
      return;
    voters.add(vote.id);
    votes[vote.action] = (votes[vote.action] ?? 0) + 1;
    if (!ends) {
      ends = now + 6000;
      votingKey = session.key;
    }
  });
  const timer = setInterval(() => {
    if (!ends || Date.now() < ends) return;
    const session = audienceSession();
    if (session?.key === votingKey && session.expires > Date.now()) {
      const winner = (Object.keys(audienceOptions) as AudienceAction[])
        .filter((action) => votes[action])
        .sort((a, b) => (votes[b] ?? 0) - (votes[a] ?? 0))[0];
      if (winner) onAction(winner);
    }
    votes = {};
    voters = new Set();
    ends = 0;
    nextVote = Date.now() + 45000;
  }, 500);
  return () => {
    clearInterval(timer);
    stop();
  };
}
export function clipHistory(): { label: string; seconds: number }[] {
  try {
    const markers: unknown = JSON.parse(sessionStorage.getItem("campus.clips") ?? "[]");
    return Array.isArray(markers)
      ? markers.filter((item) => typeof item?.label === "string" && Number.isFinite(item.seconds)).slice(-30)
      : [];
  } catch { return []; }
}
export function clipMarker(label: string, seconds: number) {
  try {
    sessionStorage.setItem("campus.clips", JSON.stringify([...clipHistory().slice(-29), { label, seconds }]));
  } catch { /* Session storage is optional. */ }
}

export function sessionStats() {
  try {
    return (
      (JSON.parse(sessionStorage.getItem("campus.stream-stats") ?? "null") as {
        clears: number;
        deaths: number;
        seconds: number;
      } | null) ?? { clears: 0, deaths: 0, seconds: 0 }
    );
  } catch {
    return { clears: 0, deaths: 0, seconds: 0 };
  }
}
export function updateSessionStats(
  delta: Partial<ReturnType<typeof sessionStats>>,
) {
  try {
    const stats = sessionStats();
    sessionStorage.setItem(
      "campus.stream-stats",
      JSON.stringify({
        clears: stats.clears + (delta.clears ?? 0),
        deaths: stats.deaths + (delta.deaths ?? 0),
        seconds: stats.seconds + (delta.seconds ?? 0),
      }),
    );
  } catch {
    /* Session storage is optional. */
  }
}
