import { read } from "../core/storage";
import { catalog, releases } from "./releases";

export type SaveData = {
  version: 1;
  contentVersion: string;
  packVersions?: Record<string, string>;
  entries: Record<string, unknown>;
};
export type CloudSave = { revision: number; save: SaveData | null };
const keys =
  /^(save|track-[a-z0-9-]+|new-[a-z0-9-]+|content-progress|player-profile|field-records|settings|personal-bests)(\.[a-z0-9-]+)?$/;
const prefix = "campus.";
export function snapshot(): SaveData {
  const entries: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!;
    if (key.startsWith(prefix) && keys.test(key.slice(prefix.length)))
      entries[key.slice(prefix.length)] = read(key.slice(prefix.length), null);
  }
  return {
    version: 1,
    contentVersion: catalog.version,
    packVersions: Object.fromEntries(
      releases().map(({ id, version }) => [id, version]),
    ),
    entries,
  };
}
export function applySnapshot(data: SaveData) {
  if (
    data.version !== 1 ||
    !data.entries ||
    typeof data.entries !== "object" ||
    Array.isArray(data.entries) ||
    Object.keys(data.entries).some((key) => !keys.test(key))
  )
    throw Error("Incompatible save format");
  const old = snapshot();
  const apply = (before: SaveData, after: SaveData) => {
    for (const key of Object.keys(before.entries))
      if (!Object.hasOwn(after.entries, key))
        localStorage.removeItem(prefix + key);
    for (const [key, value] of Object.entries(after.entries))
      if (keys.test(key))
        localStorage.setItem(prefix + key, JSON.stringify(value));
  };
  localStorage.setItem("campus.save-recovery", JSON.stringify(old));
  try {
    apply(old, data);
  } catch (error) {
    apply(snapshot(), old);
    throw error;
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const response = await fetch("./api/" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      ...(method === "GET" ? {} : { "Content-Type": "application/json" }),
    },
    body: method === "GET" ? undefined : JSON.stringify(data ?? {}),
  });
  if (!response.headers.get("Content-Type")?.includes("application/json"))
    throw Error("The optional Campus.exe service is unavailable");
  const value = await response.json();
  if (!response.ok && !(response.status === 409 && path === "save"))
    throw Error(value.error ?? "Request failed");
  return value;
}
