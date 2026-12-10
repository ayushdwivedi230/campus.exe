import { test, expect } from "@playwright/test";

test("shows the lab, spawns actors, branches a conversation and clears the arena", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?arena=1");
  await expect(
    page.getByRole("heading", { name: "Character Lab." }),
  ).toBeVisible();
  const spawn = page.getByRole("button", { name: "Spawn character" });
  await expect(spawn).toBeEnabled();
  await page.getByRole("button", { name: "Clear arena" }).click();
  await page
    .getByRole("combobox", { name: "Character", exact: true })
    .selectOption("bro");
  await page
    .getByRole("combobox", { name: "Allegiance", exact: true })
    .selectOption("neutral");
  await page.getByRole("spinbutton", { name: "Spawn X" }).fill("205");
  await spawn.click();
  await expect(page.getByText("Actors 1", { exact: true })).toBeVisible();
  await page.keyboard.press("e");
  await expect(page.getByRole("group", { name: "Bro.exe" })).toBeVisible();
  await page.getByRole("button", { name: "Help me find a shortcut" }).click();
  await expect(page.getByText(/bro-distraction/)).toBeVisible();
  await page.getByRole("button", { name: "Clear arena" }).click();
  await expect(page.getByText(/bro-distraction/)).toHaveCount(0);
  await expect(page.getByText("Actors 0", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("persists wardrobe selections and boots with the alternate rig", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?play=1");
  await expect(page.locator("canvas")).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByText("Backbencher appearance", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "hair", exact: true })
    .selectOption("side-part");
  await page
    .getByRole("combobox", { name: "skin", exact: true })
    .selectOption("deep");
  await page
    .getByRole("combobox", { name: "outfit", exact: true })
    .selectOption("hoodie");
  await page
    .getByRole("combobox", { name: "backpack", exact: true })
    .selectOption("patch");
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.reload();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator(".loading")).toHaveCount(0);
  await page.keyboard.down("d");
  await expect(page.locator(".collectibles b")).toHaveText("1 / 3", {
    timeout: 10000,
  });
  await page.keyboard.up("d");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByText("Backbencher appearance", { exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "hair", exact: true }),
  ).toHaveValue("side-part");
  await expect(
    page.getByRole("combobox", { name: "outfit", exact: true }),
  ).toHaveValue("hoodie");
  expect(errors).toEqual([]);
});

test("stuns and clears a hostile actor, then recovers from temporary concealment", async ({
  page,
}) => {
  await page.goto("/?arena=1");
  const spawn = page.getByRole("button", { name: "Spawn character" });
  await expect(spawn).toBeEnabled();
  await page.getByRole("button", { name: "Clear arena" }).click();
  await page
    .getByRole("combobox", { name: "Character", exact: true })
    .selectOption("zombie");
  await page.getByRole("spinbutton", { name: "Spawn X" }).fill("170");
  await spawn.click();
  await expect(page.getByText("Actors 1", { exact: true })).toBeVisible();
  await page.keyboard.press("q");
  await expect(page.getByText("Concealed", { exact: true })).toBeVisible();
  await page.keyboard.press("f");
  await page.waitForTimeout(380);
  await page.keyboard.press("f");
  await expect(page.getByText("Actors 0", { exact: true })).toBeVisible();
  await expect(page.getByText("Visible", { exact: true })).toBeVisible({
    timeout: 5000,
  });
  await expect(page.getByText("Vitals 3", { exact: true })).toBeVisible();
});
