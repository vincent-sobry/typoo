// Home progress block: XP level, today's goal and streak as 3 rows of the same width.
const { test, expect } = require("@playwright/test");
const { player, openApp } = require("./helpers");

test("home: bars end where the week strip ends, details show on hover", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await openApp(page, player({ xp: 300, flags: { tour: 1, rev: 1, days2: 1 } }));
  await expect(page.locator("#pXp")).toHaveText("300 XP");
  await expect(page.locator("#pTitle")).toHaveText(/^\d+ · \S/);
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
  await page.hover("#skBox");
  await expect.poll(() => op("#wFreeze")).toBe("1");
  await expect.poll(() => op("#pNext")).toBe("0");
});

for (const lang of ["nl", "en", "fr", "it"]) {
  test(`home: hover texts fit on one line next to the title (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 657 });
    await openApp(page, player({ lang, xp: 99999, flags: { tour: 1, rev: 1, days2: 1 }, days: [] }));
    for (const box of ["#pLevelBox", "#skBox"]) {
      const fit = await page.locator(box).evaluate((b) => { const r = b.getBoundingClientRect(); return [...b.querySelectorAll(".ph > *")].every((e) => { const q = e.getBoundingClientRect(); return q.left >= r.left - 1 && q.right <= r.right + 1 && q.height < 24; }); });
      expect(fit, box).toBe(true);
    }
  });
}
