import { test, expect, type Page } from "@playwright/test";
async function walk(page: Page, x: number) {
  await page.keyboard.down("d");
  await expect
    .poll(
      async () =>
        Number(
          await page.getByRole("progressbar").getAttribute("aria-valuenow"),
        ),
      { intervals: [15], timeout: 6500 },
    )
    .toBeGreaterThan(x);
  await page.keyboard.up("d");
}
async function start(page: Page, id: string) {
  await page.goto("/?level=" + id);
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
}
test("jump between the relay platforms and ring the exit", async ({ page }) => {
  await start(page, "roof-relay");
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
});
test("evade the hall monitor and complete the quiet zone", async ({ page }) => {
  await start(page, "quiet-period");
  await page.keyboard.down("s");
  await walk(page, 500);
  await walk(page, 860);
  await page.keyboard.up("s");
  await page.keyboard.down("Shift");
  await walk(page, 954);
  await page.keyboard.up("Shift");
  await expect(
    page.getByRole("heading", { name: "Reach the exit bell and press E" }),
  ).toBeVisible();
  await page.keyboard.press("e");
  await expect(
    page.getByText("Chapter cleared!", { exact: true }),
  ).toBeVisible();
});
