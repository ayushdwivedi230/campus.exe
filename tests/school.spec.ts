import { expect, test, type Page } from "@playwright/test";

async function walk(page: Page, x: number, fire = false) {
  const meter = page.getByRole("progressbar");
  let previous = -1;
  await page.keyboard.down("d");
  try {
    for (let n = 0; n < 130; n++) {
      const current = Number(await meter.getAttribute("aria-valuenow"));
      if (current >= x - 10) return;
      if (fire && n % 2 === 0) await page.keyboard.press("f");
      if (n % 3 === 0 && Math.abs(current - previous) < 6)
        await page.keyboard.press("Space", { delay: 90 });
      previous = current;
      await page.waitForTimeout(90);
    }
    throw Error("Unable to reach " + x + " from " + previous);
  } finally {
    await page.keyboard.up("d");
  }
}
async function use(page: Page, x: number) {
  await walk(page, x - 23);
  await page.waitForTimeout(240);
  await page.keyboard.press("e");
}
const ids = [
  "late-again",
  "phone-under-desk",
  "homework-zombies",
  "locker-404",
  "pt-sirs-revenge",
  "surprise-test",
  "staff-room-dimension",
  "principal-supreme",
];
for (const id of ids)
  test("completes " + id, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/?level=" + id);
    await expect(page.locator(".loading")).toHaveCount(0);
    await expect(page.locator("canvas")).toBeVisible();
    let width = 0;
    switch (id) {
      case "late-again":
        await use(page, 205);
        for (
          let i = 0;
          i < 4 &&
          (await page
            .getByRole("heading", { name: "Silence the alarms" })
            .isVisible());
          i++
        ) {
          await page.waitForTimeout(320);
          await page.keyboard.press("e");
        }
        await expect(
          page.getByRole("heading", { name: "Sign the attendance register" }),
        ).toBeVisible();
        await use(page, 515);
        await use(page, 1335);
        await use(page, 1830);
        width = 2820;
        break;
      case "phone-under-desk":
        await use(page, 552);
        await use(page, 1000);
        await page.getByRole("button", { name: "Autoplay reels" }).click();
        await page.keyboard.press("e");
        await page.getByRole("button", { name: "Silent mode" }).click();
        width = 1850;
        break;
      case "homework-zombies":
        await walk(page, 1510, true);
        await use(page, 1600);
        width = 2140;
        break;
      case "locker-404":
        await use(page, 330);
        await use(page, 570);
        await use(page, 810);
        await use(page, 1050);
        await use(page, 1500);
        width = 2050;
        break;
      case "pt-sirs-revenge":
        await walk(page, 1380);
        await use(page, 1610);
        width = 2340;
        break;
      case "surprise-test":
        await use(page, 390);
        await page.getByRole("button", { name: "Air horn" }).click();
        await page.keyboard.press("e");
        await page.getByRole("button", { name: "Whisper" }).click();
        await use(page, 1380);
        await page.getByRole("button", { name: "Circle" }).click();
        width = 1920;
        break;
      case "staff-room-dimension":
        await use(page, 350);
        await use(page, 1130);
        await use(page, 1820);
        await page
          .getByRole("button", { name: "Principal's bell report" })
          .click();
        width = 2380;
        break;
      case "principal-supreme":
        await use(page, 716);
        await use(page, 1290);
        await use(page, 1890);
        width = 2500;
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
    expect(errors).toEqual([]);
  });
