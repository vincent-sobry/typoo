// Press feedback: buttons squish and ripple on press, but never during typing runs.
const { test, expect } = require("@playwright/test");
const { player, openApp } = require("./helpers");

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
});
test.afterEach(async ({ page }) => {
  expect(page.errors, "no JavaScript errors").toEqual([]);
});

test("a home tile squishes, ripples and bounces its letters, then cleans up", async ({ page }) => {
  await openApp(page, player());
  const tile = page.locator("#mRain");
  await tile.hover();
  await page.mouse.down();
  await expect(tile).toHaveClass(/fx-press/);
  await expect(tile.locator(".fx-ripple")).toHaveCount(1);
  await expect(tile.locator("b .fx-l").first()).toBeAttached();
  // All effects are gone after 300 ms, and the title text is back.
  await page.waitForTimeout(400);
  await expect(page.locator(".fx-wave")).toHaveCount(0);
  await expect(page.locator(".fx-l")).toHaveCount(0);
});

test("no press feedback during a typing run", async ({ page }) => {
  await openApp(page, player());
  await page.locator("#mContinue").click();
  await expect(page.locator("#type")).toBeVisible();
  await page.locator("#tBlind").hover();
  await page.mouse.down();
  await expect(page.locator("#tBlind")).not.toHaveClass(/fx-press/);
  await expect(page.locator(".fx-ripple")).toHaveCount(0);
  await page.mouse.up();
});

test("reduced motion: only a short highlight, no ripple", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page, player());
  await page.locator("#hSettings").hover();
  await page.mouse.down();
  await expect(page.locator("#hSettings")).toHaveClass(/fx-press/);
  await expect(page.locator(".fx-ripple")).toHaveCount(0);
  await page.mouse.up();
});

test("border glow plays with the squish", async ({ page }) => {
  await openApp(page, player());
  await page.locator("#hSettings").hover();
  await page.mouse.down();
  const names = await page.locator("#hSettings").evaluate((el) => el.getAnimations().map((a) => a.animationName));
  expect(names).toEqual(expect.arrayContaining(["fxSquish", "fxGlow"]));
  await page.mouse.up();
});

test("click sound: on by default, off with the Settings switch, never during a run", async ({ page }) => {
  await openApp(page, player());
  await page.locator("#hSettings").click();
  expect(await page.evaluate("window.__clicks || 0")).toBe(1);
  await page.locator('#setClicks button[data-v="0"]').click();
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem("typo.v1")))).clicks).toBe(0);
  const before = await page.evaluate("window.__clicks || 0");
  await page.locator("#setClose").click();
  expect(await page.evaluate("window.__clicks || 0")).toBe(before);
  // Back on: still silent during a typing run.
  await page.evaluate("state.clicks = 1; goHome()");
  await page.locator("#mContinue").click();
  const inRun = await page.evaluate("window.__clicks || 0");
  await page.locator("#tBlind").click();
  expect(await page.evaluate("window.__clicks || 0")).toBe(inRun);
});

const ring = (loc) => loc.evaluate((el) => +getComputedStyle(el, "::before").opacity);

test("hover: the cyan ring fades in and the button lifts; the press bursts the ring", async ({ page }) => {
  await openApp(page, player());
  const tile = page.locator("#mRain");
  await tile.hover();
  await expect.poll(() => ring(tile)).toBe(1);
  expect(await tile.evaluate((el) => getComputedStyle(el).translate)).toBe("0px -2px");
  await page.mouse.down();
  const names = await tile.evaluate((el) => el.getAnimations({ subtree: true }).map((a) => a.animationName));
  expect(names).toEqual(expect.arrayContaining(["fxSquish", "fxGlow", "fxBurst"]));
  await page.mouse.up();
});

test("hover: no ring on locked tiles and during a typing run", async ({ page }) => {
  await openApp(page, player());
  const locked = page.locator(".mode.locked").first();
  await locked.hover();
  await page.waitForTimeout(250);
  expect(await ring(locked)).toBe(0);
  await page.locator("#mContinue").click();
  await expect(page.locator("#type")).toBeVisible();
  await page.locator("#tBlind").hover();
  await page.waitForTimeout(250);
  expect(await ring(page.locator("#tBlind"))).toBe(0);
});

test("hover, reduced motion: the ring shows at once, the button does not move", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page, player());
  await page.locator("#hSettings").hover();
  expect(await ring(page.locator("#hSettings"))).toBe(1);
  expect(await page.locator("#hSettings").evaluate((el) => getComputedStyle(el).translate)).toBe("none");
});

test("hover: only the 6 Golden Rules tiles get a gold ring; the other rules buttons stay cyan", async ({ page }) => {
  await openApp(page, player());
  const tile = page.locator("#rules .rall button").first();
  await tile.hover();
  await expect.poll(() => ring(tile)).toBe(1);
  expect(await tile.evaluate((el) => getComputedStyle(el, "::before").borderTopColor)).toBe("rgb(255, 215, 122)");
  const rbtn = page.locator("#rules .rbtn").first();
  expect(await rbtn.evaluate((el) => getComputedStyle(el, "::before").borderTopColor)).toBe("rgb(34, 211, 238)");
  // The other rules buttons keep the app style: no bevel.
  expect(await rbtn.evaluate((el) => getComputedStyle(el).backgroundImage)).toBe("none");
  expect(await page.locator("#hSettings").evaluate((el) => getComputedStyle(el, "::before").borderTopColor)).toBe("rgb(34, 211, 238)");
});

test("hover shine: the light runs over the button and along the border, then cleans up", async ({ page }) => {
  await openApp(page, player());
  const tile = page.locator("#mRain");
  await tile.hover();
  await expect(tile.locator(".fx-shine")).toHaveCount(1);
  await expect(tile.locator(".fx-shring")).toHaveCount(1);
  await page.waitForTimeout(700);
  await expect(page.locator(".fx-shine, .fx-shring")).toHaveCount(0);
});

test("press on a Golden Rules tile: gold glow and a gold ripple", async ({ page }) => {
  await openApp(page, player());
  const btn = page.locator("#rules .rall button").first();
  await btn.hover();
  await page.mouse.down();
  expect(await btn.locator(".fx-ripple").evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("rgb(255, 215, 122)");
  await page.mouse.up();
});
