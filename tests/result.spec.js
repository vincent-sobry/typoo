// Result screen: the card is in the centre of the window, and nothing is cut off on short screens.
const { test, expect } = require("@playwright/test");
const { player, openApp, typeAll } = require("./helpers");

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
});
test.afterEach(async ({ page }) => {
  expect(page.errors, "no JavaScript errors").toEqual([]);
});

async function toResult(page) {
  await openApp(page, player());
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  await page.waitForTimeout(300);
  return page.locator("#result .result").boundingBox();
}

test("result card in the centre of a tall window", async ({ page }) => {
  await page.setViewportSize({ width: 1538, height: 1000 });
  const b = await toResult(page);
  const vw = 1538, vh = 1000;
  expect(Math.abs(b.x + b.width / 2 - vw / 2)).toBeLessThan(12);          // centred horizontally
  const top = b.y, bottom = vh - (b.y + b.height);
  expect(top).toBeGreaterThan(60);                                          // not glued to the top
  expect(Math.abs(top - bottom)).toBeLessThan(12);                          // centred vertically
});

test("short window (1366x657): the whole card can be seen, the page scrolls if needed", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  const b = await toResult(page);
  expect(b.y).toBeGreaterThanOrEqual(0);                                    // top not cut off
  await page.locator("#rNext").scrollIntoViewIfNeeded();
  await expect(page.locator("#rNext")).toBeInViewport();                    // buttons can be reached
});

test("result lock: keys do nothing for 3 s, clicks for 1 s, the main button fills up", async ({ page }) => {
  await openApp(page, player(), { resultLock: true });
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  await expect(page.locator("#rNext")).toHaveClass(/filling/);
  await page.keyboard.press("Enter");                                       // still typing: ignored
  await page.keyboard.press("Escape");
  await page.keyboard.type("asdf");
  await expect(page.locator("#result")).toBeVisible();
  await page.click("#rRetry");                                              // too soon: ignored
  await expect(page.locator("#result")).toBeVisible();
  await page.waitForTimeout(3100);
  await expect(page.locator("#rNext")).not.toHaveClass(/filling/);         // ready: the fill is gone
  await page.keyboard.press("Enter");                                       // after the lock: next chapter
  await expect(page.locator("#type")).toBeVisible();
});

test("result lock: a click works after 1 s", async ({ page }) => {
  await openApp(page, player(), { resultLock: true });
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  await page.waitForTimeout(1100);
  await page.click("#rRetry");
  await expect(page.locator("#type")).toBeVisible();
});

test("Keebo: the balloon is tight around its text, Keebo stays inside the KPI row, 1 or 2 rows keep the same space", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await openApp(page, player());
  const look = (msg) => page.evaluate((m) => {
    showResult({ title: "Keebo", stars: 1, res: { acc: 95, wpm: 20, secs: 60, miss: { e: 2 } }, xp: 30, msg: m, retry: () => {}, next: null });
    const b = $("#rBubble"), k = $("#result .botbox"), r = document.createRange(); r.selectNodeContents(b);
    const rows = [...r.getClientRects()], L = Math.min(...rows.map((x) => x.left)), R = Math.max(...rows.map((x) => x.right));
    const bb = b.getBoundingClientRect(), bot = $("#result .botbox .bot").getBoundingClientRect(), kpi = $("#result .rstats").getBoundingClientRect();
    const above = k.getBoundingClientRect().top - $("#rWeak").getBoundingClientRect().bottom, below = kpi.top - k.getBoundingClientRect().bottom;
    return { slack: bb.width - (R - L), h: bb.height, left: bot.left - kpi.left, right: kpi.right - bb.right, above, below };
  }, msg);
  const one = await look("Nice run!");
  const two = await look("It's late, dev. 🌙 Sleep makes your fingers faster. No XP or stars now. See you tomorrow!");
  expect(two.h).toBeGreaterThan(one.h + 10);                                // 2 rows
  for (const v of [one, two]) {
    expect(v.slack).toBeLessThan(40);                                       // padding (28) + a few px: tight
    expect(v.left).toBeGreaterThanOrEqual(-0.5);                            // Keebo inside the KPI row
    expect(v.right).toBeGreaterThanOrEqual(-0.5);
  }
  expect(Math.abs(two.above - one.above)).toBeLessThan(1);                  // the same space above
  expect(Math.abs(two.below - one.below)).toBeLessThan(1);                  // and below
});
