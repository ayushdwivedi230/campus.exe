import { test, expect, type Page } from "@playwright/test";
async function walk(page: Page, target: number, action?: string) {
  const route = page.getByRole("progressbar");
  let previous = -999;
  let jumping = false;
  let tick = 0;
  for (let step = 0; step < 135; step++) {
    const x = Number(await route.getAttribute("aria-valuenow"));
    if (x >= target - 12) {
      await page.keyboard.up("d");
      await page.keyboard.up("Space");
      return;
    }
    await page.keyboard.down("d");
    if (jumping) {
      await page.keyboard.up("Space");
      jumping = false;
    }
    if (Math.abs(x - previous) < 8 && step > 0) {
      await page.keyboard.down("Space");
      jumping = true;
    }
    if (action && tick++ % 2 === 0) await page.keyboard.press(action);
    previous = x;
    await page.waitForTimeout(170);
  }
  throw Error("Could not reach " + target + " from " + previous);
}
test("completes the three chapters through gameplay controls", async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.goto("/?play=1");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  for (const [n, x] of [410, 1260, 2320].entries()) {
    await walk(page, x, "f");
    const counter = page.locator(".collectibles b");
    for (let attempt = 0; attempt < 10; attempt++) {
      if ((await counter.innerText()).startsWith(String(n + 1))) break;
      const playerX = Number(await page.getByRole("progressbar").getAttribute("aria-valuenow"));
      const distance = x - playerX;
      if (Math.abs(distance) > 12) {
        const direction = distance > 0 ? "d" : "a";
        await page.keyboard.down(direction);
        await page.waitForTimeout(Math.min(180, Math.abs(distance) * 3));
        await page.keyboard.up(direction);
        await page.waitForTimeout(170);
      }
      await page.keyboard.down("Space");
      await page.waitForTimeout(380);
      await page.keyboard.up("Space");
      await page.waitForTimeout(420);
    }
    await expect(page.locator(".collectibles b")).toHaveText(n + 1 + " / 3");
  }
  await walk(page, 2690, "f");
  await page.keyboard.press("e");
  await page.getByRole("button", { name: "Next chapter" }).click();
  await expect(page.locator("h1")).toContainText("The last samosa");
  await walk(page, 2500, "f");
  await expect(page.locator(".collectibles b")).toHaveText("1 / 1");
  await page.keyboard.press("e");
  await page.getByRole("button", { name: "Next chapter" }).click();
  await expect(page.locator("h1")).toContainText("The final bell");
  await walk(page, 330);
  await page.keyboard.press("e");
  await expect(page.getByRole("status")).toContainText("Box picked up");
  await walk(page, 500);
  await page.keyboard.press("e");
  // Passing the locked gate verifies the pressure switch even if another line replaces its dialogue.
  await walk(page, 2010, "f");
  await page.keyboard.press("q");
  for (let i = 0; i < 32; i++) {
    if ((await page.locator(".collectibles b").innerText()).startsWith("3"))
      break;
    await page.keyboard.press("f");
    await page.waitForTimeout(380);
  }
  await expect(page.locator(".collectibles b")).toHaveText("3 / 3");
  await walk(page, 2430);
  await page.keyboard.press("e");
  await expect(
    page.getByRole("heading", { name: "Campus cleared!" }),
  ).toBeVisible();
});

