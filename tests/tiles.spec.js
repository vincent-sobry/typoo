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

test("all game tiles have a silver border, also the warm-up and the daily sentence", async ({ page }) => {
  const q = {}; for (let i = 0; i < 3; i++) q[i] = { stars: 1, wpm: 15, acc: 95 };
  await openApp(page, player({ lessons: { qwerty: q, azerty: {} } }));
  const c = (sel) => page.locator(sel).evaluate((e) => getComputedStyle(e).borderTopColor);
  expect(await c("#mRace")).toBe("rgba(170, 177, 194, 0.5)");
  expect(await c("#mWarm")).toBe("rgba(170, 177, 194, 0.5)");
  await page.locator("#mDaily").evaluate((e) => e.classList.remove("locked"));
  expect(await c("#mDaily")).toBe("rgba(170, 177, 194, 0.5)");
});

test("a locked tile is as high as an open tile (the lock sits on the icon)", async ({ page }) => {
  await openApp(page, player());
  await expect(page.locator("#mWarm")).toHaveClass(/locked/);
  const hw = await page.locator("#mWarm").evaluate((e) => e.getBoundingClientRect().height);
  const hr = await page.locator("#mRain").evaluate((e) => e.getBoundingClientRect().height);
  expect(Math.abs(hw - hr)).toBeLessThan(2);
});

test("open tile: same white space under the explainer as above the title; explainer starts under the title", async ({ page }) => {
  await openApp(page, player());
  await page.hover("#mRace");
  await page.waitForTimeout(600);
  const g = await page.locator("#mRace").evaluate((t) => {
    const r = t.getBoundingClientRect(), b = t.querySelector("b").getBoundingClientRect(), s = t.querySelector("small");
    const range = document.createRange(); range.selectNodeContents(t.querySelector("b")); const bt = range.getBoundingClientRect();
    range.selectNodeContents(s); const st = range.getBoundingClientRect();
    return { above: bt.top - r.top, below: r.bottom - st.bottom, left: st.left - bt.left };
  });
  expect(Math.abs(g.above - g.below)).toBeLessThanOrEqual(3);
  expect(Math.abs(g.left)).toBeLessThanOrEqual(1);
});

test("the warm-up tile hides after the warm-up today and comes back on a new day", async ({ page }) => {
  const q = {}; for (let i = 0; i < 3; i++) q[i] = { stars: 1, wpm: 15, acc: 95 };
  const d = new Date(); const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  await openApp(page, player({ lessons: { qwerty: q, azerty: {} }, warmup: { last: today, count: 1 } }));
  await expect(page.locator("#mWarm")).toBeHidden();
  await page.evaluate(() => { state.warmup.last = "2020-01-01"; renderHome(); });
  await expect(page.locator("#mWarm")).toBeVisible();
});

test("a Games title above the games, after Continue and Smart Practice", async ({ page }) => {
  await openApp(page, player());
  await expect(page.locator("#home .modes .mhead")).toHaveText("Games");
  const after = await page.locator("#home .modes .mhead").evaluate((h) => h.previousElementSibling.id);
  expect(after).toBe("mSmart");   // Smart Practice is practice, not a game (owner, 2026-11-29)
});

test("the shine stays inside the tile: its layer is clipped to the tile box", async ({ page }) => {
  await openApp(page, player());
  await page.locator("#mRace").scrollIntoViewIfNeeded();   // the list can be taller than the test window
  const bb = await page.locator("#mRace").boundingBox();
  await page.mouse.move(bb.x + bb.width - 30, bb.y + bb.height / 2);
  const r = await page.locator("#mRace").evaluate((t) => {
    const sh = t.querySelector(":scope>.fx-shine"); if (!sh) return "no shine";
    const a = sh.getBoundingClientRect(), b = t.getBoundingClientRect();
    return { disp: getComputedStyle(sh).display, inside: a.width > 0 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1 };
  });
  expect(r).toEqual({ disp: "block", inside: true });
});

test("game tiles open and close smoothly: real text height, close starts at once", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openApp(page, player({ flags: { tour: 1, rev: 1 } }));
  const tile = page.locator("#mRain"), sm = tile.locator("small");
  const h = () => sm.evaluate((e) => e.getBoundingClientRect().height);
  const full = await sm.evaluate((e) => e.scrollHeight);
  await tile.hover();
  await expect.poll(h).toBeCloseTo(full, 0);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(90);
  const mid = await h();
  expect(mid, "closing has started after 90 ms (no dead wait)").toBeLessThan(full - 2);
  expect(mid, "and is not done yet (animated)").toBeGreaterThan(0);
  await expect.poll(h).toBe(0);
});

test("tile to tile: the old tile closes as the new one opens, so the tiles under them do not move", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openApp(page, player({ flags: { tour: 1, rev: 1 } }));
  // Two tiles next to each other with the same explainer height, and a tile under them.
  const ids = await page.$$eval("#home .modes .mode", (bs) => bs.filter((b) => b.offsetParent && !b.classList.contains("locked")).map((b) => [b.id, b.querySelector("small").scrollHeight]));
  let i = ids.findIndex((x, k) => k + 2 < ids.length && x[1] === ids[k + 1][1]);
  expect(i, "a pair with the same explainer height").toBeGreaterThanOrEqual(0);
  const [a, b, below] = [ids[i][0], ids[i + 1][0], ids[i + 2][0]];
  await page.hover("#" + a);
  await expect(page.locator("#" + a)).toHaveClass(/open/);
  await page.waitForTimeout(500);
  // Record the top of the tile under both, every frame, while the mouse moves to the next tile.
  await page.evaluate((sel) => { const c = document.querySelector(sel); window.__tops = [];
    const t0 = performance.now(); const f = () => { window.__tops.push(c.getBoundingClientRect().top); if (performance.now() - t0 < 900) requestAnimationFrame(f); }; f(); }, "#" + below);
  await page.hover("#" + b);
  await page.waitForTimeout(1000);
  const tops = await page.evaluate(() => window.__tops);
  expect(Math.max(...tops) - Math.min(...tops), "the tile under them stays in place").toBeLessThanOrEqual(1.5);
  await expect(page.locator("#" + b)).toHaveClass(/open/);
  await expect(page.locator("#" + a)).not.toHaveClass(/open/);
});

test("chapter tile KPIs: muted grey and small dim icons at rest, full colours on hover", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openApp(page, player({ lessons: { qwerty: { 0: { stars: 2, wpm: 22, acc: 97 } }, azerty: {} } }));
  const tile = page.locator(".lesson").first();
  const look = () => tile.evaluate((t) => {
    const cs = (s) => getComputedStyle(t.querySelector(s));
    return { unit: cs(".k small").color, wpm: cs(".k b").color, acc: cs(".k.acc b").color, star: cs(".k.s b").color,
      icon: cs(".k i").opacity, scale: cs(".k i").scale };
  });
  const rest = await look();
  expect(rest.wpm).toBe(rest.unit);
  expect(rest.acc).toBe(rest.unit);
  expect(rest.star).toBe(rest.unit);
  expect(+rest.icon).toBeLessThan(1);
  expect(rest.scale).not.toBe("1");
  await tile.hover();
  const hov = await look();
  expect(hov.acc).toBe("rgb(62, 224, 137)");
  expect(hov.star).toBe("rgb(255, 212, 59)");
  expect(hov.wpm).not.toBe(hov.unit);
  expect(+hov.icon).toBe(1);
});

test("chapter tiles: cyan hover border and ring, no moving shine; game tiles keep their shine", async ({ page }) => {
  await openApp(page, player({ lessons: { qwerty: { 0: { stars: 2, wpm: 22, acc: 97 } }, azerty: {} } }));
  const tile = page.locator(".lesson").first();
  await page.mouse.move(5, 5);
  await tile.hover();
  await expect(tile).toHaveCSS("border-top-color", "rgb(34, 211, 238)");
  expect(await tile.evaluate((t) => getComputedStyle(t, "::before").opacity)).not.toBe("0");
  await expect(tile.locator(":scope>.fx-shine, :scope>.fx-shring")).toHaveCount(0);
  const game = page.locator(".modes .mode:visible").first();
  await page.mouse.move(5, 5);
  await game.hover();
  await expect(game.locator(":scope>.fx-shine")).toHaveCount(1);
});
