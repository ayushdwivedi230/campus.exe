import { test, expect } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("missing speech shows a caption and audio preferences persist", async ({
  page,
}) => {
  await page.route("**/audio/voice/slip-intro.mp3", (route) => route.abort());
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.goto("/?play=1");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  await page.keyboard.down("d");
  await expect(page.locator(".voice-caption")).toContainText(
    "That slip counts as attendance",
  );
  await page.keyboard.up("d");
  expect(failures).toEqual([]);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByText("Audio levels", { exact: true }).click();
  const music = page.getByRole("slider", { name: "music", exact: true });
  await music.fill("0.2");
  await page.getByRole("combobox", { name: "Jumpscares", exact: true }).selectOption("off");
  await page.reload();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByText("Audio levels", { exact: true }).click();
  await expect(music).toHaveValue("0.2");
  await expect(page.getByRole("combobox", { name: "Jumpscares", exact: true })).toHaveValue(
    "off",
  );
});

test("finale plays the farewell and clean joke in order", async ({ page }) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    localStorage.setItem(
      "campus.save",
      JSON.stringify({
        version: 1,
        level: 2,
        checkpoint: true,
        claimed: [0, 1, 2],
        complete: false,
      }),
    );
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const clip = this.src.split("/").pop();
      if (clip?.startsWith("ending-"))
        this.addEventListener(
          "playing",
          () => {
            const element = document.documentElement;
            element.dataset.endingClips =
              (element.dataset.endingClips ?? "") + clip + ",";
          },
          { once: true },
        );
      return play.call(this);
    };
  });
  await page.goto("/?play=1");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  await page.keyboard.down("Shift");
  await page.keyboard.down("d");
  await expect
    .poll(
      async () =>
        Number(
          await page.getByRole("progressbar").getAttribute("aria-valuenow"),
        ),
      { timeout: 11000, intervals: [30] },
    )
    .toBeGreaterThan(2410);
  await page.keyboard.up("d");
  await page.keyboard.up("Shift");
  await page.keyboard.press("e");
  await expect(
    page.getByRole("heading", { name: "Campus cleared!" }),
  ).toBeVisible();
  await expect(
    page.getByText("Attendance recalculated: 74.99%.", { exact: true }),
  ).toBeVisible({ timeout: 42000 });
  await expect(page.locator("html")).toHaveAttribute(
    "data-ending-clips",
    /ending-75\.mp3,ending-reply\.mp3,ending-bye\.mp3,ending-round-clean\.mp3,ending-panic-clean\.mp3,ending-cancelled\.mp3/,
    { timeout: 30000 },
  );
});



