import { test, expect } from "@playwright/test";

test("Shift increases movement speed and dialogue actually plays", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes("/audio/voice/")) {
        this.addEventListener(
          "playing",
          () => {
            document.documentElement.dataset.voicePlayed = this.src;
          },
          { once: true },
        );
      }
      return original.call(this);
    };
  });

  async function crossCorridor(sprint: boolean) {
    await page.goto("/?play=1");
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator(".loading")).toHaveCount(0);
    const route = page.getByRole("progressbar");
    await expect(route).not.toHaveAttribute("aria-valuenow", "0");
    if (sprint) await page.keyboard.down("Shift");
    await page.keyboard.down("d");
    const started = performance.now();
    await expect
      .poll(async () => Number(await route.getAttribute("aria-valuenow")), {
        intervals: [40],
        timeout: 8000,
      })
      .toBeGreaterThanOrEqual(350);
    const elapsed = performance.now() - started;
    await page.keyboard.up("d");
    if (sprint) await page.keyboard.up("Shift");
    return elapsed;
  }

  const walk = await crossCorridor(false);
  await expect(page.locator("html")).toHaveAttribute(
    "data-voice-played",
    /voice\/slip-intro\.mp3/,
  );
  const sprint = await crossCorridor(true);
  expect(sprint).toBeLessThan(walk * 0.8);
  const hud = await page.locator(".hud").boundingBox();
  expect(hud?.height).toBeLessThanOrEqual(38);
});

test("the Attendance Ghost caption plays its full spoken cue", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.endsWith("/audio/voice/present.mp3")) {
        this.addEventListener(
          "playing",
          () => {
            document.documentElement.dataset.scareVoice = "playing";
          },
          { once: true },
        );
        this.addEventListener(
          "ended",
          () => {
            document.documentElement.dataset.scareVoice = "finished";
          },
          { once: true },
        );
      }
      return play.call(this);
    };
  });
  await page.goto("/?play=1");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  await page.keyboard.down("d");
  await expect
    .poll(
      async () =>
        Number(
          await page.getByRole("progressbar").getAttribute("aria-valuenow"),
        ),
      { timeout: 9000 },
    )
    .toBeGreaterThan(620);
  await expect(page.getByText("PRESENT, SIR?!", { exact: true })).toBeVisible({
    timeout: 12000,
  });
  await page.keyboard.up("d");
  await expect(page.locator("html")).toHaveAttribute(
    "data-scare-voice",
    "finished",
  );
});
