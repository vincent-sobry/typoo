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
  const edges = await Promise.all(["#pXp", "#pNext", "#gTxt", "#gLeft", "#hStreak", "#wFreeze"].map(right));
  expect(new Set(edges).size).toBe(1);
  // Level line at the left, under the bar.
  const left = (sel) => page.locator(sel).evaluate((e) => Math.round(e.getBoundingClientRect().left));
  expect(await left("#pTitle")).toBe(await left("#pLevelBox .bar"));
  await expect(page.locator("#pTitle")).toHaveText(/^\d+ \S/);
  // Hidden until hover: XP to next level and the freeze state.
  const op = (sel) => page.locator(sel).evaluate((e) => getComputedStyle(e).opacity);
  await expect(page.locator("#pNext")).toHaveText(/^\d+ XP to level \d+$/);
  await expect.poll(() => op("#pNext")).toBe("0");
  await expect.poll(() => op("#wFreeze")).toBe("0");
  await page.hover("#pLevelBox");
  await expect.poll(() => op("#pNext")).toBe("1");
  // The value slides up half a line; the detail text slides down from under it.
  const pos = (sel) => page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left) }; });
  await page.waitForTimeout(400);
  expect((await pos("#pNext")).top).toBeGreaterThanOrEqual((await pos("#pXp")).bottom - 1);
  expect((await pos("#pNext")).top - (await pos("#pXp")).bottom).toBeLessThanOrEqual(2);

  await page.hover("#skBox");
  await expect.poll(() => op("#wFreeze")).toBe("1");
  // The freeze text shows in the white space: the KPI boxes do not move, and the text stays above them.
  const k0 = await page.locator("#home .kpis").evaluate((e) => Math.round(e.getBoundingClientRect().top));
  await page.waitForTimeout(400);
  expect(await page.locator("#home .kpis").evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBe(k0);
  const fb = await page.locator("#wFreeze").evaluate((e) => e.getBoundingClientRect().bottom);
  const kt = await page.locator("#home .kpis .kW").evaluate((e) => e.getBoundingClientRect().top + parseFloat(getComputedStyle(e, "::before").top));
  expect(fb).toBeLessThanOrEqual(kt);
  // As close to the streak as the XP and minutes details; the day letters under the text fade out.
  const gap = (await pos("#wFreeze")).top - (await pos("#hStreak")).bottom;
  expect(gap).toBeGreaterThanOrEqual(-1); expect(gap).toBeLessThanOrEqual(2);
  const covered = await page.evaluate(() => { const f = document.querySelector("#wFreeze").getBoundingClientRect();
    return [...document.querySelectorAll("#wDays .wd")].filter((d) => d.querySelector("small").getBoundingClientRect().right > f.left - 3)
      .every((d) => getComputedStyle(d.querySelector("small")).opacity === "0"); });
  expect(covered).toBe(true);
  // Today's goal: the minutes still to go show under the value; the row does not grow.
  await expect(page.locator("#gLeft")).toHaveText("10 min to goal");
  const g0 = await page.locator("#gGoalBox").evaluate((e) => e.offsetHeight);
  await page.hover("#gGoalBox");
  await expect.poll(() => op("#gLeft")).toBe("1");
  await page.waitForTimeout(400);
  expect(await page.locator("#gGoalBox").evaluate((e) => e.offsetHeight)).toBe(g0);
  expect((await pos("#gLeft")).top - (await pos("#gTxt")).bottom).toBeLessThanOrEqual(2);
  await expect.poll(() => op("#pNext")).toBe("0");
});

for (const lang of ["nl", "en", "fr", "it"]) {
  test(`home: hover texts fit on one line under the bar (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 657 });
    await openApp(page, player({ lang, xp: 99999, flags: { tour: 1, rev: 1, days2: 1 }, days: [] }));
    for (const [box, sel, other] of [["#pLevelBox", "#pNext", "#pTitle"], ["#skBox", "#wFreeze", null], ["#gGoalBox", "#gLeft", null]]) {
      await page.hover(box); await page.waitForTimeout(400);
      const fit = await page.evaluate(([box, sel, other]) => { const r = document.querySelector(box).getBoundingClientRect(), q = document.querySelector(sel).getBoundingClientRect();
        const o = other && document.querySelector(other).getBoundingClientRect();
        return q.left >= r.left - 1 && q.right <= r.right + 1 && q.height < 24 && (!o || q.left >= o.right + 4); }, [box, sel, other]);
      expect(fit, sel).toBe(true);
    }
  });
}

test("home KPIs: icon and value only; hover grows the box and shows the name, nothing moves", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await openApp(page, player({ xp: 300, bestWpm: 30, flags: { tour: 1, rev: 1, days2: 1 } }));
  const kpi = page.locator("#home .kpis .kW"), name = kpi.locator("small");
  const op = () => name.evaluate((e) => getComputedStyle(e).opacity);
  const box = (l) => l.evaluate((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
  expect(await op()).toBe("0");
  const b0 = await box(kpi), o0 = await box(page.locator("#home .kpis .kS")), m0 = await page.locator("#home .modes").evaluate((e) => Math.round(e.getBoundingClientRect().top));
  await kpi.hover();
  await expect.poll(op).toBe("1");
  await expect.poll(async () => (await box(kpi)).w).toBeGreaterThan(b0.w + 20);
  expect((await box(page.locator("#home .kpis .kS"))).w).toBeLessThan(o0.w - 10);
  expect((await box(kpi)).h).toBe(b0.h);
  // The visible box grows in height too (into the white space), and the value scales up.
  const bg = () => kpi.evaluate((e) => getComputedStyle(e, "::before").top);
  await expect.poll(bg).toBe("-5px");
  expect(await kpi.locator(".kv").evaluate((e) => getComputedStyle(e).scale)).toBe("1.25");
  // Over the gap between two boxes the open box stays open (no close and open again).
  const g = await page.evaluate(() => { const a = document.querySelector("#home .kpis .kW").getBoundingClientRect(); return { x: a.right + 3, y: a.top + a.height / 2 }; });
  await page.mouse.move(g.x, g.y); await page.waitForTimeout(250);
  expect(await page.locator("#home .kpis").getAttribute("data-on")).toBe("kW");
  await page.mouse.move(5, 5);
  await expect.poll(op).toBe("0");
  expect(await page.locator("#home .modes").evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBe(m0);
  // The name fits on one line in the big box.
  const fit = await name.evaluate((e) => e.scrollWidth <= e.clientWidth + 1);
  expect(fit).toBe(true);
});

for (const [w, h] of [[1366, 657], [1440, 900], [1920, 1080]]) {
  test(`home KPIs: 20 px white space above and below the boxes (${w}x${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, player({ xp: 300, flags: { tour: 1, rev: 1, days2: 1 } }));
    const g = await page.evaluate(() => {
      const k = document.querySelector("#home .kpis .kW"), kb = k.getBoundingClientRect(), pre = getComputedStyle(k, "::before");
      const top = kb.top + parseFloat(pre.top), bot = kb.bottom - parseFloat(pre.bottom);
      const m = [...document.querySelectorAll("#home .modes > *")].find((e) => e.getBoundingClientRect().height > 0);
      return [Math.round(top - document.querySelector("#skBox .prow").getBoundingClientRect().bottom), Math.round(m.getBoundingClientRect().top - bot)];
    });
    expect(g).toEqual([20, 20]);
  });
}

test("home KPIs: from outside the row, the box width animates (no jump from rest)", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await openApp(page, player({ xp: 300, flags: { tour: 1, rev: 1, days2: 1 } }));
  const kpi = page.locator("#home .kpis .kW");
  const w0 = (await kpi.boundingBox()).width;
  // Open from rest and sample the width each frame: it must pass through values between rest and open.
  const ws = await kpi.evaluate((e) => new Promise((res) => { const out = [], t0 = performance.now();
    e.dispatchEvent(new PointerEvent("pointerenter"));
    const f = () => { out.push(e.getBoundingClientRect().width); if (performance.now() - t0 < 700) requestAnimationFrame(f); else res(out); }; requestAnimationFrame(f); }));
  const end = ws[ws.length - 1];
  expect(end).toBeGreaterThan(w0 * 1.4);
  expect(ws.filter((w) => w > w0 + 2 && w < end - 5).length, "growing over several frames").toBeGreaterThanOrEqual(3);
});
