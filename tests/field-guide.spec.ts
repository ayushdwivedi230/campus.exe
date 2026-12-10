import { expect, test } from "@playwright/test";

test("illustrated title and chapter map reflect actual records", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("campus.booted", "1");
    localStorage.setItem(
      "campus.field-records",
      JSON.stringify({ "late-again": { best: 30.1, deaths: 2, items: 1 } }),
    );
    localStorage.setItem(
      "campus.content-progress",
      JSON.stringify({ completed: ["late-again"], rewards: [], chapters: [] }),
    );
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Campus.exe", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Main menu" }).getByRole("link"),
  ).toHaveCount(9);
  await page
    .getByRole("button", { name: "Talk to the Attendance Ghost" })
    .click();
  await expect(
    page.getByText("Attendance check. You still owe me 0.01%."),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("title.png") });
  await page.getByRole("link", { name: "Campaigns", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "School Is Not Normal", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Best 0:30 · 2 retries/)).toBeVisible();
  await page.getByRole("button", { name: /College Is Cursed Locked/ }).click();
  await expect(
    page.getByText(/Clear School Is Not Normal first/).first(),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("campaign.png") });
});
test("new run opens gameplay and the scene can be skipped and replayed", async ({
  page,
}, info) => {
  await page.addInitScript(() => sessionStorage.setItem("campus.booted", "1"));
  await page.goto("/");
  await page.getByRole("link", { name: "New Game", exact: true }).click();
  await expect(page).toHaveURL(/new=.+level=late-again/);
  await expect(page.locator("canvas")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Skip scene", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pause game", exact: true }).click();
  await page.getByRole("button", { name: "Replay scene", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Skip scene", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Skip scene", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Skip scene", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("gameplay.png") });
});
test("settings persist and a standard pad moves the player", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const pad = {
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
    Object.defineProperty(window, "testGamepad", { value: pad });
  });
  await page.goto("/?play=1&panel=settings");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("HUD layout").selectOption("streamer");
  await page.getByLabel("High contrast").check();
  await page.getByLabel("Screen shake").uncheck();
  await page.reload();
  await expect(page.getByLabel("HUD layout")).toHaveValue("streamer");
  await expect(page.getByLabel("High contrast")).toBeChecked();
  await expect(page.getByLabel("Screen shake")).not.toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page.locator(".loading")).toHaveCount(0);
  await page.evaluate(() => {
    (
      window as unknown as { testGamepad: { axes: number[] } }
    ).testGamepad.axes[0] = 1;
  });
  await expect
    .poll(async () =>
      Number(await page.getByRole("progressbar").getAttribute("aria-valuenow")),
    )
    .toBeGreaterThan(185);
});
test("daily chaos opens an isolated timed route", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("campus.booted", "1"));
  await page.goto("/");
  await page.getByRole("link", { name: "Daily Chaos", exact: true }).click();
  await expect(page).toHaveURL(/daily=1&level=/);
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".hud")).toContainText("TIME");
  expect(
    await page.evaluate(() => localStorage.getItem("campus.save")),
  ).toBeNull();
});

test("the illustrated title fits a narrow screen", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Daily Chaos", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.screenshot({ path: info.outputPath("mobile-title.png") });
});
