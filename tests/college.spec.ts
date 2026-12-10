import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const registry = JSON.parse(
  readFileSync(
    new URL("../src/content/registry.json", import.meta.url),
    "utf8",
  ),
) as typeof import("../src/content/registry.json");

async function walk(page: Page, x: number, attack = false) {
  const meter = page.getByRole("progressbar");
  let last = -100,
    stuck = 0;
  await page.keyboard.down("d");
  if (attack) await page.keyboard.down("Shift");
  try {
    for (let n = 0; n < 150; n++) {
      const here = Number(await meter.getAttribute("aria-valuenow"));
      if (here >= x - 9) return;
      stuck = Math.abs(last - here) < 6 ? stuck + 1 : 0;
      if (stuck >= 3) {
        await page.keyboard.press("Space", { delay: 295 });
        stuck = 0;
      }
      if (attack && n % 3 === 0) await page.keyboard.press("f");
      last = here;
      await page.waitForTimeout(94);
    }
    throw Error("Could not reach " + x + " from " + last);
  } finally {
    await page.keyboard.up("Shift");
    await page.keyboard.up("d");
  }
}
async function use(page: Page, x: number) {
  await walk(page, x - 29);
  await page.waitForTimeout(230);
  await page.keyboard.press("e");
}
const chapter = registry.chapters.find((c) => c.id === "college-is-cursed")!;
const required = registry.chapters
  .filter((c) => chapter.unlock.includes(c.id))
  .flatMap((c) => c.levels);
test("college requires the school chapter by stable ID", async ({ page }) => {
  await page.goto("/?track=college");
  await expect(
    page.getByText("Complete School Is Not Normal to unlock this chapter."),
  ).toBeVisible();
});
for (const id of chapter.levels)
  test("clears " + id, async ({ page }) => {
    await page.addInitScript(
      (completed) =>
        localStorage.setItem(
          "campus.content-progress",
          JSON.stringify({ completed, rewards: [] }),
        ),
      required,
    );
    const failures: string[] = [];
    page.on("pageerror", (e) => failures.push(e.message));
    await page.goto("/?level=" + id);
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator(".loading")).toHaveCount(0);
    const choose = async (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    let width = 0;
    switch (id) {
      case "welcome-to-college":
        await use(page, 370);
        await use(page, 715);
        await use(page, 1340);
        width = 1950;
        break;
      case "the-75-percent-curse":
        await use(page, 355);
        await expect(page.getByText("57.49%", { exact: true })).toBeVisible();
        await use(page, 1480);
        await expect(page.getByText("85.49%", { exact: true })).toBeVisible();
        width = 1920;
        break;
      case "canteen-royale":
        await walk(page, 2025, true);
        for (let i = 0; i < 12; i++) {
          await page.keyboard.press("f");
          await page.waitForTimeout(360);
          if (
            await page
              .getByRole("heading", { name: "Check the victory tray" })
              .count()
          )
            break;
        }
        await expect(
          page.getByRole("heading", { name: "Check the victory tray" }),
        ).toBeVisible();
        // The chase can carry the runner past the tray or leave them in hitstun.
        const tray = page.getByRole("heading", { name: "Check the victory tray" });
        for (let attempt = 0; attempt < 20 && await tray.isVisible(); attempt++) {
          const x = Number(await page.getByRole("progressbar").getAttribute("aria-valuenow"));
          if (Math.abs(x - 2065) > 19) {
            const key = x > 2065 ? "a" : "d";
            await page.keyboard.press(key, { delay: Math.min(200, Math.abs(x - 2065) * 2) });
          } else await page.keyboard.press("e");
          await page.waitForTimeout(120);
        }
        await expect(tray).toHaveCount(0);
        const champion = page.getByRole("heading", {
          name: "Defeat the bite-sized champion",
        });
        let direction = "d";
        for (let i = 0; i < 50 && await champion.isVisible(); i++) {
          const x = Number(await page.getByRole("progressbar").getAttribute("aria-valuenow"));
          if (x >= 2230) direction = "a";
          if (x <= 1970) direction = "d";
          await page.keyboard.press(direction, { delay: 100 });
          await page.keyboard.press("f");
          await page.waitForTimeout(130);
        }
        await expect(champion).toHaveCount(0);
        width = 2320;
        break;
      case "assignment-apocalypse":
        await use(page, 420);
        await walk(page, 1740, true);
        await use(page, 1850);
        width = 2230;
        break;
      case "group-project-from-hell":
        await use(page, 400);
        await use(page, 770);
        await use(page, 1455);
        await choose("Give the USB the credit");
        width = 2270;
        break;
      case "the-infinite-viva":
        await use(page, 575);
        await choose("I refuse to count");
        await use(page, 1250);
        await use(page, 1540);
        await choose("For the attendance register");
        await page.keyboard.press("e");
        await choose("Because the exit is over there");
        width = 2240;
        break;
      case "hostel-after-midnight":
        await use(page, 400);
        await use(page, 748);
        await use(page, 1200);
        width = 2180;
        break;
      case "the-attendance-portal":
        await use(page, 520);
        await walk(page, 1095);
        await page.waitForTimeout(1300);
        await page.keyboard.press("e");
        await expect(page.getByRole("heading",{name:"Decide what to do with the original register"})).toBeVisible();
        await use(page, 1780);
        await choose("Free the process");
        width = 2440;
        break;
      case "internal-marks-meltdown":
        await use(page, 1795);
        width = 2320;
        break;
      case "the-hod-internal-final-form":
        await use(page, 817);
        await expect(
          page.getByRole("heading", {
            name: "Phase II · Disable the mark sheet",
          }),
        ).toBeVisible();
        await page.reload();
        await expect(page.locator("canvas")).toBeVisible();
        await expect(page.locator(".loading")).toHaveCount(0);
        await use(page, 1240);
        await use(page, 1700);
        await use(page, 2210);
        width = 2720;
        break;
    }
    await walk(page, width - 130);
    await expect(
      page.getByRole("heading", { name: "Reach the exit bell and press E" }),
    ).toBeVisible();
    await use(page, width - 100);
    await expect(
      page.getByRole("heading", { name: "Chapter cleared!" }),
    ).toBeVisible();
    expect(failures).toEqual([]);
  });
