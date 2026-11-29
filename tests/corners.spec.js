// Concentric corners: a ring or frame around a rounded box has the same corner centre (outer radius = inner radius + gap).
const { test, expect } = require("@playwright/test");
const { player, openApp } = require("./helpers");

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
});
test.afterEach(async ({ page }) => {
  expect(page.errors, "no JavaScript errors").toEqual([]);
});

test("the hover ring radius is the button radius + 4 px", async ({ page }) => {
  await openApp(page, player());
  await page.hover("#mRace");
  const r = await page.locator("#mRace").evaluate((b) => [parseFloat(getComputedStyle(b).borderTopLeftRadius), parseFloat(getComputedStyle(b, "::before").borderTopLeftRadius)]);
  expect(r[1]).toBe(r[0] + 4);
});

test("on-screen keyboard: frame radius = key radius + padding + border", async ({ page }) => {
  await openApp(page, player());
  await page.click("#mContinue");
  const v = await page.evaluate(() => {
    const kb = getComputedStyle(document.querySelector("#kb")), key = getComputedStyle(document.querySelector("#kb .key"));
    return [parseFloat(kb.borderTopLeftRadius), parseFloat(key.borderTopLeftRadius) + parseFloat(kb.paddingTop) + parseFloat(kb.borderTopWidth)];
  });
  expect(v[0]).toBe(v[1]);
});
