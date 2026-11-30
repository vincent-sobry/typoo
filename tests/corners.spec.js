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

test("the hover ring radius is the button radius + its gap: 4 px, game tiles 3 px", async ({ page }) => {
  await openApp(page, player());
  const ring = (sel) => page.locator(sel).first().evaluate((b) => {
    const cs = getComputedStyle(b), be = getComputedStyle(b, "::before");
    return [parseFloat(cs.borderTopLeftRadius), parseFloat(be.borderTopLeftRadius), parseFloat(be.top)];
  });
  await page.hover("#mRace");
  const g = await ring("#mRace");
  expect(g[1]).toBe(g[0] + 3);
  expect(g[2]).toBe(-3);
  await page.hover("#map .lesson");
  const l = await ring("#map .lesson");
  expect(l[1]).toBe(l[0] + 4);
  expect(l[2]).toBe(-4);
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
