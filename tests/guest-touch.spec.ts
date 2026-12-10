import { expect, test } from "@playwright/test";
test("guest moves with a held touch control during a backend outage", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  try {
    await context.route("**/api/**", (route) => route.abort());
    const page = await context.newPage();
    await page.goto("http://localhost:4285/handbook.html");
    await page.getByRole("link", { name: "Play now" }).click();
    await expect(page.getByRole("link", { name: "Continue", exact: false })).toBeVisible();
    await page.goto("http://localhost:4285/?level=roof-relay");
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator(".loading")).toHaveCount(0);
    const button = page.getByRole("button", { name: "Move right", exact: true });
    await button.scrollIntoViewIfNeeded();
    const box = (await button.boundingBox())!;
    const input = await context.newCDPSession(page);
    await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    try {
      await expect.poll(async () => Number(await page.getByRole("progressbar").getAttribute("aria-valuenow"))).toBeGreaterThan(175);
    } finally { await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); }
  } finally { await context.close(); }
});
