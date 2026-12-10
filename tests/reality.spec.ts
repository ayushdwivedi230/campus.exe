import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { DocumentLevel } from "../src/content/types";

const registry = JSON.parse(
  readFileSync(
    new URL("../src/content/registry.json", import.meta.url),
    "utf8",
  ),
) as typeof import("../src/content/registry.json");
const paths: Record<string, Array<string | [string, string]>> = {
  "alarm-warfare": ["master"],
  "the-one-percent-battery-curse": ["socket-a", "socket-b"],
  "the-scrolling-abyss": ["reject", "exit-feed"],
  "confidence-has-left-the-chat": [
    ["hello", "Hi. I’m a little nervous."],
    "confidence-found",
  ],
  "mom-bot-3000": ["phone", "cable", "dismiss"],
  "family-gathering-survival": [["relatives", "Sitting near the snacks"]],
  "procrastination-dimension": ["focus", "disconnect"],
  "overthinking-monster": ["focus", "ground"],
  "sharma-ji-ka-beta": ["gate-0", "gate-1", "gate-2", "gate-3"],
  "classroom-inside-a-phone": ["mute", "home"],
  "the-principal-controls-the-moon": ["gravity", "bell"],
  "bro-exe-betrayal-arc": ["machine", ["response", "Pull Bro out"]],
  "homework-multiverse": ["blue"],
  "the-great-canteen-rebellion": ["tray-release", "till"],
  "academic-time-loop": ["timetable", "reset-clock", "door"],
  "the-ghosts-origin": [
    "first-memory",
    "last-memory",
    ["alliance", "You can come with me"],
  ],
  "the-system": ["breaker-0", "breaker-1", "breaker-2", "breaker-3"],
};

async function walk(page: Page, x: number, fight = false, sprint = false) {
  const progress = page.getByRole("progressbar");
  let last = -100,
    stalled = 0;
  await page.keyboard.down("d");
  if (sprint) await page.keyboard.down("Shift");
  try {
    for (let i = 0; i < 145; i++) {
      const at = Number(await progress.getAttribute("aria-valuenow"));
      if (at >= x - 10) return;
      stalled = Math.abs(at - last) < 6 ? stalled + 1 : 0;
      if (stalled >= 3) {
        await page.keyboard.press("Space", { delay: 280 });
        stalled = 0;
      }
      if (fight && i % 3 === 0) await page.keyboard.press("f");
      last = at;
      await page.waitForTimeout(100);
    }
    throw Error("Could not reach " + x + " from " + last);
  } finally {
    await page.keyboard.up("d");
    if (sprint) await page.keyboard.up("Shift");
  }
}

for (const [id, steps] of Object.entries(paths))
  test("clears " + id, async ({ page }) => {
    test.setTimeout(95000);
    const doc = JSON.parse(
      readFileSync(
        new URL("../public/content/levels/" + id + ".json", import.meta.url),
        "utf8",
      ),
    ) as DocumentLevel;
    const parents = registry.chapters.find((c) => c.id === doc.chapter)!.unlock;
    await page.addInitScript(
      ({ parents, id }) => {
        if (!localStorage.getItem("campus.content-progress"))
          localStorage.setItem(
            "campus.content-progress",
            JSON.stringify({ completed: [], chapters: parents, rewards: [] }),
          );
        if (id === "the-system")
          localStorage.setItem(
            "campus.settings",
            JSON.stringify({
              jumpscares: "soft",
              reduced: true,
              reduceFlashes: true,
            }),
          );
      },
      { parents, id },
    );
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/?level=" + id);
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator(".loading")).toHaveCount(0);
    for (const step of steps) {
      const [key, choice] = typeof step === "string" ? [step] : step;
      const entity = doc.entities.find((e) => e.id === key)!;
      await walk(
        page,
        entity.x - 21,
        id === "the-system" || id === "overthinking-monster",
        !!doc.bossPhases,
      );
      await page.waitForTimeout(
        id === "the-principal-controls-the-moon" ? 550 : 245,
      );
      await page.keyboard.press("e");
      if (choice)
        await page.getByRole("button", { name: choice, exact: true }).click();
      const phase = doc.bossPhases?.find(
        (p) => doc.objectives.find((g) => g.id === p.goal)?.target === key,
      );
      if (phase) {
        const heading = page.getByRole("heading", {
          name: doc.objectives.find((g) => g.id === phase.goal)!.title,
          exact: true,
        });
        await page.keyboard.down("s");
        try {
          for (let n = 0; n < 30 && (await heading.isVisible()); n++) {
            const at = Number(
              await page.getByRole("progressbar").getAttribute("aria-valuenow"),
            );
            const margin = entity.width / 2 - 5;
            if (Math.abs(at - entity.x) > margin) {
              await page.keyboard.up("s");
              await page.keyboard.press(at < entity.x ? "d" : "a", {
                delay: Math.min(
                  610,
                  Math.max(140, Math.abs(at - entity.x) * 2.9),
                ),
              });
              await page.keyboard.press("q");
              await page.waitForTimeout(180);
              await page.keyboard.down("s");
            }
            await page.waitForTimeout(360);
            await page.keyboard.press("e");
          }
        } finally {
          await page.keyboard.up("s");
        }
        await expect(heading).toHaveCount(0);
        if (id === "the-system" && key === "breaker-0") {
          await page.reload();
          await expect(page.locator(".loading")).toHaveCount(0);
        }
      }
    }
    await walk(page, doc.width - 120);
    await expect(
      page.getByRole("heading", { name: "Reach the exit bell and press E" }),
    ).toBeVisible();
    await page.keyboard.press("e");
    await expect(
      page.getByRole("heading", {
        name: id === "the-system" ? "Campus cleared!" : "Chapter cleared!",
      }),
    ).toBeVisible();
    if (id === "the-system") {
      const cinematic = page.getByRole("region", { name: "Ending cinematic" });
      await expect(
        cinematic.getByText("MISSION COMPLETED — ACADEMIC COMEBACK"),
      ).toBeVisible({ timeout: 29000 });
      await expect(
        cinematic.getByText("Attendance recalculated: 74.99%."),
      ).toBeVisible();
      await expect(cinematic.locator(".ghost-portrait.calm")).toBeVisible();
      await expect(
        cinematic.getByText("ABEY OYE, ROUND TWO!", { exact: true }),
      ).toBeVisible();
      await expect(cinematic.getByText("MORE CHAOS COMING...")).toBeVisible({
        timeout: 23000,
      });
      await expect(
        page.getByText(
          "Achievement unlocked · Bhoot bhi tere se pareshan hai.",
        ),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("campus.content-progress") ?? "{}")
              .rewards,
        ),
      ).toContain("academic-comeback");
    }
    expect(errors).toEqual([]);
  });
