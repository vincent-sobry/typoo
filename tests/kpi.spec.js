// KPI boxes: one order everywhere (Time, WPM, Accuracy, Stars), icons, and a short explainer (title + aria-label) in 4 languages.
const { test, expect } = require("@playwright/test");
const { player, openApp, saved, typeAll } = require("./helpers");

test("live pills: Time, WPM, Accuracy", async ({ page }) => {
  await openApp(page, player());
  await page.click("#mContinue");
  const ids = await page.$$eval("#type .live > .pill:not(.wuclock)", (p) => p.map((e) => e.querySelector("span").id));
  expect(ids).toEqual(["lTime", "lWpm", "lAcc"]);
});

for (const lang of ["en", "nl", "fr", "it"]) {
  test(`every KPI box has an explainer (${lang})`, async ({ page }) => {
    await openApp(page, player({ lang, lessons: { qwerty: { 0: { stars: 2, wpm: 22, acc: 97 } }, azerty: {} } }));
    const sel = "#home .stats3 .stat, #type .live > .pill:not(.wuclock), #result .rstats .stat, #rStars";
    const info = await page.$$eval(sel, (els) => els.map((e) => [e.getAttribute("title"), e.getAttribute("aria-label")]));
    expect(info.length).toBe(3 + 3 + 3 + 1);
    for (const [ti, al] of info) { expect(ti && ti.length).toBeGreaterThan(8); expect(al).toBe(ti); expect(ti).not.toMatch(/^kpi\./); }
    const tile = page.locator("#map .lesson").nth(0);
    await expect(tile.locator(".w")).toHaveAttribute("title", /.{8,}/);
    await expect(tile.locator(".s")).toHaveAttribute("title", /.{8,}/);
    // The names fit in the small home boxes.
    const over = await page.$$eval("#home .stats3 .stat", (b) => b.filter((e) => e.scrollWidth > e.clientWidth + 1).length);
    expect(over).toBe(0);
  });
}

test("total time is counted (for a later statistics page): old saves start from goal days; a run adds its time", async ({ page }) => {
  await openApp(page, player({ days: ["2026-01-01", "2026-01-02"] }));
  await expect(page.locator("#sTime")).toHaveCount(0);                     // no Time box on home for now
  expect(await page.evaluate(() => totalTime())).toBe(1200);
  await page.click("#mContinue");
  await typeAll(page);
  await page.waitForTimeout(300);
  const st = await saved(page);
  expect(st.totalSecs).toBeGreaterThan(1200);
});

test("chapters and games: the KPIs are in one continuous bar with explainers", async ({ page }) => {
  await openApp(page, player());
  for (const sc of ["#type", "#meteor", "#lingo"]) {
    const bar = page.locator(`${sc} .kbar`);
    await expect(bar).toHaveCount(1);
    const pills = await bar.evaluate((b) => [...b.children].map((e) => [e.classList.contains("pill"), e.getAttribute("title") || e.querySelector("[title]")?.getAttribute("title")]));
    for (const [isPill, ti] of pills) { expect(isPill).toBe(true); expect(ti && ti.length).toBeGreaterThan(3); }
  }
});

test("run screens keep the logo and Keebo; home -> run moves logo, KPIs and Keebo", async ({ page }) => {
  await openApp(page, player(), { shared: true });
  for (const sc of ["#type", "#meteor", "#lingo"]) {
    await expect(page.locator(`${sc} .runlogo`)).toHaveCount(1);
    await expect(page.locator(`${sc} .bot`)).toHaveCount(1);
  }
  await page.click("#mContinue");
  expect(await page.locator(".sharedghost").count()).toBe(3);
  await page.waitForTimeout(800);
  await expect(page.locator(".sharedghost")).toHaveCount(0);
  await expect(page.locator("#type .runlogo")).toBeVisible();
  // and back: the run screen fades out on top, the shared parts move back
  await page.click("#tBack");
  expect(await page.locator(".sharedghost").count()).toBe(3);
  expect(await page.locator("#type.leaving").count()).toBe(1);
  await page.waitForTimeout(800);
  await expect(page.locator(".sharedghost")).toHaveCount(0);
  await expect(page.locator(".screen.leaving")).toHaveCount(0);
  expect(await page.evaluate(() => document.querySelector("#home .stats3").style.visibility)).toBe("");
});

test("the logo has the same size on home and in a run (it only moves)", async ({ page }) => {
  await openApp(page, player());
  const h = await page.locator("#home .top .logo").evaluate((e) => [e.getBoundingClientRect().height, getComputedStyle(e).fontSize]);
  await page.click("#mContinue");
  const r = await page.locator("#type .runlogo").evaluate((e) => [e.getBoundingClientRect().height, getComputedStyle(e).fontSize]);
  expect(r).toEqual(h);
});

test("reduced motion: no move, the run opens at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page, player(), { shared: true });
  await page.click("#mContinue");
  expect(await page.locator(".sharedghost").count()).toBe(0);
});

test("KPI bar: no wide gaps between icon, number and unit", async ({ page }) => {
  await openApp(page, player());
  await page.click("#mContinue");
  const gaps = await page.$$eval("#type .kbar .pill:not(.wuclock)", (ps) => ps.map((p) => {
    const i = p.querySelector(".ki").getBoundingClientRect(), n = p.querySelector("span").getBoundingClientRect();
    return n.left - i.right;
  }));
  for (const g of gaps) expect(g).toBeLessThanOrEqual(8);
});

test("result -> Retry and result -> Map: the result fades out, the next screen comes in, nothing stays behind", async ({ page }) => {
  await openApp(page, player(), { shared: true });
  await page.click("#mContinue");
  await page.waitForTimeout(700);
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  await page.click("#rRetry");
  expect(await page.locator("#result.leaving").count()).toBe(1);
  await page.waitForTimeout(600);
  await expect(page.locator(".screen.leaving")).toHaveCount(0);
  await expect(page.locator("#type")).toBeVisible();
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  await page.click("#rMap");
  await page.waitForTimeout(900);
  await expect(page.locator(".screen.leaving, .sharedghost")).toHaveCount(0);
  await expect(page.locator(".screen.behind")).toHaveCount(0);
  await expect(page.locator("#home")).toBeVisible();
});

test("chapter tiles: stars centred; KPI icons on the left edge of the first star; one KPI per line", async ({ page }) => {
  await openApp(page, player({ lessons: { qwerty: { 0: { stars: 2, wpm: 104, acc: 97 } }, azerty: {} } }));
  const m = await page.locator("#map .lesson").nth(0).evaluate((t) => {
    const r = (e) => e.getBoundingClientRect(), tile = r(t), s = r(t.querySelector(".s")), star = r(t.querySelector(".s span"));
    const ic = [...t.querySelectorAll(".w .k i")].map(r), nums = [...t.querySelectorAll(".w .k b")].map(r);
    return { mid: tile.left + tile.width / 2, smid: s.left + s.width / 2, star: star.left, ic: ic.map((x) => x.left), tops: ic.map((x) => x.top), numR: nums.map((x) => x.right), tileR: tile.right, wR: Math.max(...[...t.querySelectorAll(".w .k small")].map((x) => r(x).right)) };
  });
  expect(Math.abs(m.smid - m.mid)).toBeLessThanOrEqual(3);                  // stars centred
  for (const x of m.ic) expect(Math.abs(x - m.star)).toBeLessThanOrEqual(1); // icons under the first star
  expect(m.tops[1]).toBeGreaterThan(m.tops[0]);                             // WPM line, then accuracy line
  expect(Math.abs(m.numR[0] - m.numR[1])).toBeLessThanOrEqual(1);           // numbers right-aligned in a column
  expect(m.wR).toBeLessThan(m.tileR);                                       // the line stays inside the tile
});
