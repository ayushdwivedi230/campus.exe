import { expect, test } from "@playwright/test";

for (const mobile of [false, true]) {
  test(
    "profile active gameplay on " + (mobile ? "touch viewport" : "desktop"),
    async ({ browser }, info) => {
      const context = await browser.newContext({
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1280, height: 720 },
        hasTouch: mobile,
        isMobile: mobile,
        deviceScaleFactor: mobile ? 2 : 1,
      });
      try {
        const page = await context.newPage();
        await page.goto("http://localhost:4285/?level=roof-relay");
        await expect(page.locator(".loading")).toHaveCount(0);
        await expect(page.locator("canvas")).toBeVisible();
        await page.keyboard.down("d");
        const values = await page.evaluate(async () => {
          const frames: number[] = [];
          let previous = await new Promise<number>(requestAnimationFrame);
          for (let i = 0; i < 120; i++) {
            const next = await new Promise<number>(requestAnimationFrame);
            frames.push(next - previous);
            previous = next;
          }
          frames.sort((a, b) => a - b);
          return {
            medianFrameMs: frames[60],
            p95FrameMs: frames[114],
            resources: performance.getEntriesByType("resource").length,
          };
        });
        await page.keyboard.up("d");
        await info.attach("profile", {
          body: JSON.stringify(values),
          contentType: "application/json",
        });
        console.log(
          "PROFILE",
          mobile ? "touch" : "desktop",
          JSON.stringify(values),
        );
      } finally {
        await context.close();
      }
    },
  );
}
