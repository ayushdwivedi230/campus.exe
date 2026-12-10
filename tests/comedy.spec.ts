import { expect, test, type Page } from "@playwright/test";

test("a quiet stretch of a campaign level schedules a random comedy event", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "campus.content-progress",
      JSON.stringify({
        completed: [],
        chapters: ["school-is-not-normal"],
        rewards: [],
      }),
    );
    localStorage.setItem(
      "campus.settings",
      JSON.stringify({ randomComedy: true, jumpscares: "off", humor: "clean" }),
    );
  });
  await page.goto("/?level=welcome-to-college");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  await page.keyboard.down("d");
  await expect
    .poll(async () =>
      Number(await page.getByRole("progressbar").getAttribute("aria-valuenow")),
    )
    .toBeGreaterThan(230);
  await page.keyboard.up("d");
  await expect(
    page.getByRole("complementary", { name: "Comedy event" }),
  ).toBeVisible({ timeout: 28000 });
});

async function approach(
  page: Page,
  url: string,
  title: string,
  chapter: string,
  mode: "full" | "off" | "soft",
) {
  await page.addInitScript(
    ({ chapter, mode }) => {
      localStorage.setItem(
        "campus.content-progress",
        JSON.stringify({ completed: [], chapters: [chapter], rewards: [] }),
      );
      localStorage.setItem(
        "campus.settings",
        JSON.stringify({
          randomComedy: false,
          jumpscares: mode,
          humor: "streamer",
        }),
      );
    },
    { chapter, mode },
  );
  await page.goto(url);
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  await page.keyboard.down("d");
  const card = page.getByRole("complementary", { name: "Comedy event" });
  await expect(card.getByText(title, { exact: true })).toBeVisible();
  await page.keyboard.up("d");
  return card;
}
test("authored optional challenge works with random events disabled and preserves pause", async ({
  page,
}) => {
  const card = await approach(
    page,
    "/?level=the-scrolling-abyss",
    "Brain.exe is loading",
    "college-is-cursed",
    "off",
  );
  await card.getByRole("button", { name: "Respond [Interact]" }).click();
  await expect(
    page.getByText("Optional challenge complete. Battery +12%.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Resume game" })).toBeVisible();
});
test("turning jumpscares off preserves the authored message without an entrance", async ({
  page,
}) => {
  const card = await approach(
    page,
    "/?level=classroom-inside-a-phone",
    "Notification hijack",
    "life-exe-has-crashed",
    "off",
  );
  await expect(card).toContainText("stop checking reminders");
  await expect(card.locator("img")).toHaveCount(0);
  await expect(page.locator(".comedy-scare")).toHaveCount(0);
});
test("level studio previews scenes and reproduces an event timeline", async ({
  page,
}) => {
  await page.goto("http://localhost:4286/?editor=1");
  await page.getByText("Comedy director", { exact: true }).click();
  await page
    .getByLabel("Event", { exact: true })
    .selectOption("notification-hijack");
  await page.getByLabel("Jumpscare preview").selectOption("soft");
  await page.getByRole("button", { name: "Preview comedy event" }).click();
  await expect(
    page.getByRole("complementary", { name: "Comedy event" }),
  ).toContainText("stop checking reminders");
  await page.getByRole("button", { name: "Simulate frequency" }).click();
  const report = page
    .getByRole("status")
    .filter({ hasText: "events in 3 minutes" });
  const result = await report.textContent();
  await page.getByRole("button", { name: "Simulate frequency" }).click();
  await expect(report).toHaveText(result!);
});
