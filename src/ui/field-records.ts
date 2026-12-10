import { read, write } from "../core/storage";

type Mark = { best?: number; deaths: number; items?: number };
export const fieldRecords = () =>
  read<Record<string, Mark>>("field-records", {});
function update(id: string, change: (current: Mark) => Mark) {
  const query = new URLSearchParams(location.search);
  if (query.has("playtest") || query.has("releasePreview")) return;
  const records = fieldRecords();
  write("field-records", {
    ...records,
    [id]: change(records[id] ?? { deaths: 0 }),
  });
}
export function recordDeath(id: string) {
  update(id, (mark) => ({ ...mark, deaths: mark.deaths + 1 }));
}
export function recordClear(id: string, seconds: number, items: number) {
  update(id, (mark) => ({
    ...mark,
    best: Math.min(seconds, mark.best ?? Infinity),
    items: Math.max(items, mark.items ?? 0),
  }));
}
export function clockText(seconds: number) {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}
