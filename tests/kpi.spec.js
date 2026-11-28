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
    for (const k of await tile.locator(".w .k").all()) await expect(k).toHaveAttribute("title", /.{8,}/);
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

test("chapter tiles: line 1 only the chapter number; line 2 letters / review keys / title on one line; KPIs left, one per row", async ({ page }) => {
  await openApp(page, player({ lessons: { qwerty: { 0: { stars: 2, wpm: 104, acc: 97 } }, azerty: {} } }));
  const tiles = page.locator("#map .lesson");
  await expect(tiles.nth(0).locator(".n")).toHaveText("CHAPTER 1");
  await expect(tiles.nth(0).locator(".t")).toHaveText("Letters: F J");
  const m = await page.evaluate(() => {
    const L = [...document.querySelectorAll("#map .lesson")];
    const one = L.every((t) => { const e = t.querySelector(".t"); return e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().height < 30; });
    const t0 = L[0], r = (e) => e.getBoundingClientRect(), ks = [...t0.querySelectorAll(".w .k")];
    return { one, lefts: ks.map((k) => Math.round(r(k).left)), tops: ks.map((k) => r(k).top), tileL: r(t0).left, n: ks.length,
      texts: ks.map((k) => k.textContent), titles: L.map((t) => t.querySelector(".t").textContent) };
  });
  expect(m.one).toBe(true);                                                 // line 2 never wraps or overflows
  expect(m.n).toBe(3);
  expect(m.texts).toEqual(["⚡104WPM", "🎯97%", "⭐2/ 3"]);
  expect(new Set(m.lefts).size).toBe(1);                                    // all KPI rows start at the same x
  expect(m.lefts[0] - m.tileL).toBeGreaterThan(14);                         // indented
  expect(m.tops[1]).toBeGreaterThan(m.tops[0]); expect(m.tops[2]).toBeGreaterThan(m.tops[1]);
  expect(m.titles).toContain("Review: F J D K");                       // first review: chapters 1 and 2
  expect(m.titles).toContain("Boss level");
});

test("run screens: no Map button, the logo goes home, full chapter title next to the logo", async ({ page }) => {
  await openApp(page, player());
  for (const sc of ["#type", "#meteor", "#lingo"]) {
    await expect(page.locator(`${sc} .btn`, { hasText: "Map" })).toHaveCount(0);
    const logo = page.locator(`${sc} button.runlogo`);
    await expect(logo).toHaveCount(1);
    await expect(logo).toHaveAttribute("title", "Back to the map (Esc)");
    await expect(logo).toHaveAttribute("aria-label", "Back to the map (Esc)");
  }
  await page.click("#mContinue");
  const title = page.locator("#tTitle");
  await expect(title).toHaveText(await page.evaluate("`Chapter 1 · ${lessonsFlat()[0].title}`"));
  const [l, h] = await page.evaluate(() => [document.querySelector("#type .runlogo").getBoundingClientRect(), document.querySelector("#tTitle").getBoundingClientRect()].map((r) => ({ x: r.x, r: r.right, cy: r.y + r.height / 2 })));
  expect(h.x).toBeGreaterThan(l.r);                 // right of the logo
  expect(h.x - l.r).toBeLessThan(30);               // close to it
  expect(Math.abs(h.cy - l.cy)).toBeLessThan(8);    // on the same line
  await page.click("#type .runlogo");
  await expect(page.locator("#home")).toBeVisible();
  // other languages
  await page.evaluate(() => { state.lang = "nl"; applyLang(); });
  await expect(page.locator("#tBack")).toHaveAttribute("title", "Terug naar de kaart (Esc)");
  await page.click("#mContinue");
  await expect(title).toHaveText(/^Hoofdstuk 1 · /);
});
