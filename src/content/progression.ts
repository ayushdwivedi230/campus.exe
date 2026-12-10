import { catalog as registry } from "../live/releases";
import { read, write } from "../core/storage";
export interface RecordBook {
  completed: string[];
  rewards: string[];
  chapters: string[];
  unlockedChapters?: string[];
}
export function recordBook(): RecordBook {
  const book = read<RecordBook>("content-progress", {
    completed: [],
    rewards: [],
    chapters: [],
  });
  const old = read<{ level?: number; complete?: boolean; levelId?: string }>(
    "save",
    {},
  );
  const ids = ["roll-call", "lunch-run", "final-bell"],
    previous = old.levelId ? ids.indexOf(old.levelId) : (old.level ?? 0);
  const migrated = ids.slice(0, old.complete ? 3 : Math.max(0, previous));
  const completed = [...new Set([...book.completed, ...migrated])];
  return {
    completed,
    chapters: chapterClears(completed, book.chapters),
    rewards: book.rewards ?? [],
    unlockedChapters: book.unlockedChapters ?? [],
  };
}
function chapterClears(completed: string[], saved: string[] = []) {
  return [
    ...new Set([
      ...saved,
      ...registry.chapters
        .filter(
          (c) =>
            c.enabled &&
            c.levels.length > 0 &&
            c.levels.every((id) => completed.includes(id)),
        )
        .map((c) => c.id),
    ]),
  ];
}
export function award(id: string, rewards: string[]) {
  const b = recordBook();
  const completed = [...new Set([...b.completed, id])];
  const chapters = chapterClears(completed, b.chapters);
  const unlockedChapters = [
    ...new Set([
      ...(b.unlockedChapters ?? []),
      ...registry.chapters
        .filter((chapter) => unlocked(chapter, { ...b, chapters }))
        .map((chapter) => chapter.id),
    ]),
  ];
  write("content-progress", {
    completed,
    chapters,
    unlockedChapters,
    rewards: [...new Set([...b.rewards, ...rewards])],
  });
}
export function unlocked(
  chapter: (typeof registry.chapters)[number],
  book = recordBook(),
) {
  return (
    chapter.enabled &&
    chapter.availability === "free" &&
    chapter.dependencies.every((dep) =>
      registry.chapters.some((c) => c.enabled && c.id === dep),
    ) &&
    (book.unlockedChapters?.includes(chapter.id) ||
      chapter.unlock.every((id) => book.chapters.includes(id)))
  );
}
