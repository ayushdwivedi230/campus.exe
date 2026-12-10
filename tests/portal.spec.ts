import { expect, test } from "@playwright/test";
import { extname, resolve, sep } from "node:path";
const types: Record<string, string> = {
  ".js": "text/javascript", ".css": "text/css", ".html": "text/html",
  ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".mp3": "audio/mpeg",
};
test("static release plays from a nested portal path with storage and workers restricted", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  try {
    const root = resolve("dist");
    await context.route("https://campus.invalid/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (!path.startsWith("/portal/")) return route.fulfill({ status: 404 });
      const file = resolve(root, decodeURIComponent(path.slice(8)) || "index.html");
      if (!file.startsWith(root + sep)) return route.fulfill({ status: 404 });
      try { await route.fulfill({ path: file, contentType: types[extname(file)] }); }
      catch { await route.fulfill({ status: 404 }); }
    });
    await context.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException("Storage unavailable", "QuotaExceededError"); };
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("https://campus.invalid/portal/");
    await expect(page.getByRole("link", { name: "Daily Chaos", exact: true })).toBeVisible();
    await expect(page.locator(".ink-boot")).toHaveCount(0);
    await page.goto("https://campus.invalid/portal/?level=roof-relay");
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator(".loading")).toHaveCount(0);
    await page.keyboard.down("d");
    await expect.poll(async () => Number(await page.getByRole("progressbar").getAttribute("aria-valuenow"))).toBeGreaterThan(170);
    await page.keyboard.up("d");
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});
