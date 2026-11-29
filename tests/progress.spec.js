// Home progress block: XP level, today's goal and streak as 3 rows of the same width.
const { test, expect } = require("@playwright/test");
const { player, openApp } = require("./helpers");

test("home: bars end where the week strip ends, details show on hover", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await openApp(page, player({ xp: 300, flags: { tour: 1, rev: 1, days2: 1 } }));
  await expect(page.locator("#pXp")).toHaveText("300 XP");
  await expect(page.locator("#pTitle")).toHaveText(/^\d+ [^·\s]/);
  const right = (sel) => page.locator(sel).evaluate((e) => Math.round(e.getBoundingClientRect().right));
  const week = await right("#wDays");
  expect(await right("#pLevelBox .bar")).toBe(week);
  expect(await right("#gBox .bar")).toBe(week);
  // Value column: XP, level line, minutes and streak end at the same right edge.
  const edges = await Promise.all(["#pXp", "#pTitle", "#gTxt", "#hStreak"].map(right));
  expect(new Set(edges).size).toBe(1);
  // Hidden until hover: XP to next level and the freeze state.
  const op = (sel) => page.locator(sel).evaluate((e) => getComputedStyle(e).opacity);
  await expect(page.locator("#pNext")).toHaveText(/^\d+ XP to level \d+$/);
  await expect.poll(() => op("#pNext")).toBe("0");
  await expect.poll(() => op("#wFreeze")).toBe("0");
  await page.hover("#pLevelBox");
  await expect.poll(() => op("#pNext")).toBe("1");
  // Under the bar: the XP text is left of the level line; the streak row opens for the freeze text.
  const pos = (sel) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left) }; });
  expect((await pos("#pNext")).top).toBeGreaterThanOrEqual((await pos("#pLevelBox .bar")).bottom);
  expect((await pos("#pNext")).left).toBe((await pos("#pLevelBox .bar")).left);
  const h0 = await page.locator("#skBox").evaluate((e) => e.offsetHeight);
  await page.hover("#skBox");
  await expect.poll(() => op("#wFreeze")).toBe("1");
  await expect.poll(() => page.locator("#skBox").evaluate((e) => e.offsetHeight)).toBeGreaterThan(h0 + 10);
  expect((await pos("#wFreeze")).top).toBeGreaterThanOrEqual((await pos("#wDays")).bottom);
  await expect.poll(() => op("#pNext")).toBe("0");
});

for (const lang of ["nl", "en", "fr", "it"]) {
  test(`home: hover texts fit on one line under the bar (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 657 });
    await openApp(page, player({ lang, xp: 99999, flags: { tour: 1, rev: 1, days2: 1 }, days: [] }));
    for (const [box, sel, other] of [["#pLevelBox", "#pNext", "#pTitle"], ["#skBox", "#wFreeze", null]]) {
      await page.hover(box); await page.waitForTimeout(400);
      const fit = await page.evaluate(([box, sel, other]) => { const r = document.querySelector(box).getBoundingClientRect(), q = document.querySelector(sel).getBoundingClientRect();
        const o = other && document.querySelector(other).getBoundingClientRect();
        return q.left >= r.left - 1 && q.right <= r.right + 1 && q.height < 24 && (!o || q.right <= o.left - 4); }, [box, sel, other]);
      expect(fit, sel).toBe(true);
    }
  });
}
