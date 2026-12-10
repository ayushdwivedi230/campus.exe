import { test, expect } from "@playwright/test";
test("plays, collects, pauses, remaps and reloads offline", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?play=1");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  await page.keyboard.down("d");
  await expect(page.locator(".collectibles b")).toContainText("1 / 3", {
    timeout: 8000,
  });
  await page.keyboard.up("d");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Controls", exact: true }).click();
  await page.getByRole("button", { name: "Jump", exact: true }).click();
  await page.keyboard.press("j");
  await expect(
    page.getByRole("button", { name: "Jump", exact: true }),
  ).toHaveText("J");
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const principalAtlas="./assets/characters/principal/atlas.webp";
  expect(await page.evaluate(async (url) => !!(await caches.match(url)), principalAtlas)).toBe(false);
  await page.getByRole("button", {name:"Settings",exact:true}).click();
  await page.getByRole("button", {name:"Download dialogue for offline play"}).click();
  await expect(page.getByText("Dialogue available offline.",{exact:true})).toBeVisible({timeout:15000});
  await page.getByRole("button", {name:"Close menu"}).click();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".loading")).toHaveCount(0);
  await expect(page.locator(".collectibles b")).toHaveText("1 / 3");
  await expect(page.locator(".keys")).toContainText("J");
  expect(await page.evaluate(async()=>{
    const res=await fetch("./audio/voice/present.mp3");
    return res.ok && (await res.arrayBuffer()).byteLength>1024;
  })).toBe(true);
  expect(await page.evaluate(async (url) => {
    const response=await fetch(url);
    return response.ok && (await response.arrayBuffer()).byteLength>1024;
  },principalAtlas)).toBe(true);
  expect(errors).toEqual([]);
});
test("mobile touch movement and settings", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("http://localhost:4285/?play=1");
  await expect(page.locator(".loading")).toHaveCount(0);
  const button = page.getByRole("button", { name: "Move right" });
  await expect(button).toBeVisible();
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + 8, box.y + 8);
  await page.mouse.down();
  await expect(page.locator(".collectibles b")).toHaveText("1 / 3", {
    timeout: 8500,
  });
  await page.mouse.up();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Reduced motion").check();
  await expect(page.getByLabel("Reduced motion")).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await context.close();
});
