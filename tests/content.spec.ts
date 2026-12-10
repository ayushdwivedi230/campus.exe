import { test, expect } from "@playwright/test";
test("library loads each independent content bundle in the game", async ({
  page,
}) => {
  for (const [id, title] of [
    ["roof-relay", "Rooftop relay"],
    ["quiet-period", "Silent study period"],
    ["refund-counter", "The refund counter"],
  ]) {
    await page.goto("/?level=" + id);
    await expect(page.locator("h1")).toContainText(title);
    await expect(page.locator(".loading")).toHaveCount(0);
    await expect(page.locator("canvas")).toBeVisible();
  }
  await page.keyboard.down("d");
  await expect
    .poll(
      async () =>
        Number(
          await page.getByRole("progressbar").getAttribute("aria-valuenow"),
        ),
      { intervals: [16] },
    )
    .toBeGreaterThan(387);
  await page.keyboard.up("d");
  await page.keyboard.press("e");
  await expect(page.getByRole("status").first()).toContainText("refund");
  await expect(
    page.getByText("Reach the exit bell and press E", { exact: true }),
  ).toBeVisible();
  await page.keyboard.down("d");
  await expect.poll(async () => Number(await page.getByRole("progressbar").getAttribute("aria-valuenow"))).toBeGreaterThan(1400);
  await page.keyboard.up("d");
  await page.keyboard.press("e");
  await expect(page.getByText("Chapter cleared!", { exact: true })).toBeVisible();
});
test("production excludes the studio; developer canvas exports and playtests a fourth level", async ({
  page,
}) => {
  await page.goto("/?editor=1");
  await expect(page.getByRole("heading", { name: "Level studio" })).toHaveCount(
    0,
  );
  await page.goto("http://localhost:4286/?editor=1");
  await expect(
    page.getByRole("heading", { name: "Level studio" }),
  ).toBeVisible();
  await page.getByLabel("Level ID", { exact: true }).fill("fourth-elective");
  await page.getByLabel("Title", { exact: true }).fill("Fourth elective");
  await page.getByRole("button", { name: "box", exact: true }).click();
  await page.getByLabel("Level canvas").click({ position: { x: 250, y: 170 } });
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await page.getByRole("button", { name: "Validate", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Valid level");
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export pack" }).click();
  expect((await file).suggestedFilename()).toBe("fourth-elective.pack.json");
  await page.getByRole("button", { name: "Playtest" }).click();
  await expect(page.locator("h1")).toContainText("Fourth elective");
  await expect(page.locator(".loading")).toHaveCount(0);
});
