// v2.0 extras: key names in the app language (UX-27), daily sentence record by accuracy (UX-34),
// WPM badges need 95%+ accuracy (UX-33).
const { test, expect } = require("@playwright/test");
const { player, openApp, saved } = require("./helpers");

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
});
test.afterEach(async ({ page }) => {
  expect(page.errors, "no JavaScript errors").toEqual([]);
});

const keyNames = (page) => page.evaluate(() =>
  [...document.querySelectorAll("#kb .key.sp:not(.space):not(.blank)")].map((k) => k.textContent).filter((x) => x && x !== "⌫"));

test("key names on the on-screen keyboard follow the app language", async ({ page }) => {
  await openApp(page, player({ lang: "fr", layout: "azerty", kbd: "fr" }));
  expect(await keyNames(page)).toEqual(["Tab", "Entrée", "Verr. Maj", "Maj", "Maj"]);
  await page.evaluate(() => { state.lang = "it"; applyLang(); buildKeyboard(); });
  expect(await keyNames(page)).toEqual(["Tab", "Invio", "Bloc Maiusc", "Maiusc", "Maiusc"]);
  await page.evaluate(() => { state.lang = "en"; setKbd("us"); applyLang(); buildKeyboard(); });
  expect(await keyNames(page)).toEqual(["Tab", "Caps", "Enter", "Shift", "Shift"]);
});

test("daily record: accuracy first, WPM breaks a tie, at least 90%", async ({ page }) => {
  await openApp(page, player());
  const r = await page.evaluate(() => {
    const d = { best: 30, bestAcc: 96 };
    return [
      dailyBeats(d, 97, 20),          // more accuracy, slower: record
      dailyBeats(d, 96, 31),          // same accuracy, faster: record
      dailyBeats(d, 96, 30),          // same: no record
      dailyBeats(d, 95, 60),          // less accuracy, much faster: no record
      dailyBeats({ best: 0 }, 89, 40), // under 90%: never
      dailyBeats({ best: 0 }, 90, 5),  // first record
    ];
  });
  expect(r).toEqual([true, true, false, false, false, true]);
});

test("daily record of an old save: accuracy of the last run when it set the record, else 90", async ({ page }) => {
  await openApp(page, player());
  const r = await page.evaluate(() => [
    dailyBestAcc({ best: 30, wpm: 30, acc: 97.6 }),
    dailyBestAcc({ best: 30, wpm: 25, acc: 99 }),
    dailyBestAcc({ best: 0 }),
  ]);
  expect(r).toEqual([97, 90, 0]);
});

test("WPM badges count only runs with 95%+ accuracy; old saves start from the history", async ({ page }) => {
  const hist = [{ d: "2026-01-01", wpm: 33, acc: 94 }, { d: "2026-01-02", wpm: 24, acc: 96 }];
  await openApp(page, player({ bestWpm: 33, history: hist }));
  const st = await page.evaluate(() => ({ b95: state.bestWpm95, w20: BADGES.find((b) => b.id === "w20").t(), w30: BADGES.find((b) => b.id === "w30").t() }));
  expect(st).toEqual({ b95: 24, w20: true, w30: false });
  const b = await page.evaluate(() => { checkBadges(); return state.badges; });
  expect(b.w20, "the 20 WPM badge is earned").toBeTruthy();
  expect(b.w30, "33 WPM at 94% does not give the 30 WPM badge").toBeFalsy();
});

test("a badge earned before stays earned", async ({ page }) => {
  await openApp(page, player({ bestWpm: 45, badges: { w40: "2026-11-01" }, history: [] }));
  await expect(page.locator("#home")).toBeVisible();
  expect(await page.evaluate(() => { checkBadges(); return state.badges.w40; })).toBe("2026-11-01");
});
