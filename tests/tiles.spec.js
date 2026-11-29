// Game tiles on home: only the title shows; hover opens the tile and the explainer comes in word by word. Silver border.
const { test, expect } = require("@playwright/test");
const { player, openApp } = require("./helpers");

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
});
test.afterEach(async ({ page }) => {
  expect(page.errors, "no JavaScript errors").toEqual([]);
});

const h = (page, sel) => page.locator(sel).evaluate((e) => e.getBoundingClientRect().height);

test("title only; hover opens the tile and the explainer words come in", async ({ page }) => {
  await openApp(page, player());
  const tile = page.locator("#mRace");
  const closed = await h(page, "#mRace");
  expect(await h(page, "#mRace small")).toBe(0);
  await tile.hover();
  await expect(tile.locator("small .tw").first()).toBeVisible();
  await page.waitForTimeout(600);
  expect(await h(page, "#mRace"), "the tile opens down").toBeGreaterThan(closed + 8);
  await expect(tile.locator("small")).toHaveText("Beat the bot in a typing race");
  expect(await tile.locator("small .tw").count()).toBe(7);
  await page.mouse.move(5, 5);
  await expect(tile.locator("small .tw")).toHaveCount(0);
  await expect(tile.locator("small")).toHaveText("Beat the bot in a typing race");
});

test("game tiles have a silver border; warm-up and daily sentence keep their colour", async ({ page }) => {
  const q = {}; for (let i = 0; i < 3; i++) q[i] = { stars: 1, wpm: 15, acc: 95 };
  await openApp(page, player({ lessons: { qwerty: q, azerty: {} } }));
  const c = (sel) => page.locator(sel).evaluate((e) => getComputedStyle(e).borderTopColor);
  expect(await c("#mRace")).toBe("rgba(170, 177, 194, 0.5)");
  expect(await c("#mWarm")).toBe("rgb(31, 184, 107)");
});

test("a locked tile is as high as an open tile (the lock sits on the icon)", async ({ page }) => {
  await openApp(page, player());
  await expect(page.locator("#mWarm")).toHaveClass(/locked/);
  const hw = await page.locator("#mWarm").evaluate((e) => e.getBoundingClientRect().height);
  const hr = await page.locator("#mRain").evaluate((e) => e.getBoundingClientRect().height);
  expect(Math.abs(hw - hr)).toBeLessThan(2);
});
