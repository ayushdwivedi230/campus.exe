import { test, expect, type Page } from "@playwright/test";

async function walk(page: Page, target: number) {
  await page.keyboard.down("d");
  await expect
    .poll(
      async () =>
        Number(
          await page.getByRole("progressbar").getAttribute("aria-valuenow"),
        ),
      { intervals: [15], timeout: 6500 },
    )
    .toBeGreaterThan(target);
  await page.keyboard.up("d");
}
test("installs, clears, shares and removes the router bonus without changing campaign saves", async ({
  page,
}) => {
  await page.goto("/?front=releases");
  await page.evaluate(() =>
    localStorage.setItem(
      "campus.save",
      JSON.stringify({ levelId: "roll-call", version: 2 }),
    ),
  );
  await page.getByRole("button", { name: "Download pack" }).click();
  await expect(page.getByText("Installed", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "View chapter" }).click();
  await expect(
    page.getByRole("heading", {
      name: "Principal Inside the Wi-Fi Router",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Play level" }).click();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  await walk(page, 240);
  await page.keyboard.down("Space");
  await walk(page, 340);
  await page.keyboard.up("Space");
  await expect(page.locator(".collectibles b")).toContainText("1 / 2");
  await page.waitForTimeout(420);
  await page.keyboard.down("Space");
  await walk(page, 555);
  await page.keyboard.up("Space");
  await expect(page.locator(".collectibles b")).toContainText("2 / 2");
  await walk(page, 954);
  await page.keyboard.press("e");
  await expect(
    page.getByText("Chapter cleared!", { exact: true }),
  ).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download result card" }).click();
  expect((await downloaded).suggestedFilename()).toBe("campus-result.png");
  await page.goto("/?front=achievements");
  await expect(
    page.getByText("★ Guest Wi-Fi Auditor", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("★ Unplugged the Principal", { exact: true }),
  ).toBeVisible();
  await page.goto("/?front=releases");
  await page.getByRole("button", { name: "Remove pack" }).click();
  await expect(
    page.getByRole("button", { name: "Download pack" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("campus.save")!).levelId,
    ),
  ).toBe("roll-call");
  await page
    .getByRole("button", { name: "Restore previous content selection" })
    .click();
  await expect(page.getByText("Installed", { exact: true })).toBeVisible();
});
test("persists streamer settings independently of account and opens a resettable level timer", async ({
  page,
}) => {
  await page.goto("/?front=stream");
  await page.getByLabel("Streamer HUD and clean dialogue").check();
  await page.getByLabel("Mute music for streams").check();
  await page.getByLabel("Result-card nickname").fill("Clip Goblin");
  await page.reload();
  await expect(
    page.getByLabel("Streamer HUD and clean dialogue"),
  ).toBeChecked();
  await expect(page.getByLabel("Mute music for streams")).toBeChecked();
  await expect(page.getByLabel("Result-card nickname")).toHaveValue(
    "Clip Goblin",
  );
  await page.goto("/?front=speedrun");
  await page.getByLabel("Run category").selectOption("level");
  await page.getByRole("link", { name: "Open run" }).click();
  await expect(page.locator(".hud")).toContainText("TIME");
  await page.getByRole("button", { name: "Pause game", exact: true }).click();
  await page.getByRole("button", { name: "Reset timed run" }).click();
  await expect(page).toHaveURL(/attempt=/);
});
