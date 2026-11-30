// Settings: items in groups, the Done row stays visible. Test tools are in the dev test menu, not in Settings.
const { test, expect } = require("@playwright/test");
const { player, openApp } = require("./helpers");

test("settings: groups in order, Done stays visible at Chromebook size", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await openApp(page, player({ flags: { tour: 1 } }));
  await page.click("#hSettings");
  const groups = await page.locator("#settings .setgrp h3 span").evaluateAll((e) => e.map((x) => x.dataset.t));
  expect(groups).toEqual(["set.gPlayer", "set.gHelp", "set.gSound", "set.gGuide", "set.gData"]);
  await expect(page.locator("#setSlide")).toHaveCount(1);
  expect(await page.locator("#setSlide button").count()).toBe(2);       // On / Off
  await expect(page.locator("#settings #setNewDayGo, #settings #setChSel")).toHaveCount(0);   // test tools: dev menu only
  await expect(page.locator("#setClose")).toBeInViewport();
  await page.locator("#settings .setbody").evaluate((b) => (b.scrollTop = b.scrollHeight));
  await expect(page.locator("#setClose")).toBeInViewport();
  await page.click("#setClose");
  await expect(page.locator("#settings")).toBeHidden();
});

// A v1.1 backup: no review chapters, no streak days, no tour flag.
const v11 = () => { const q = {}; for (let i = 0; i < 7; i++) q[i] = { stars: 2, wpm: 14, acc: 95 };
  return player({ name: "Old", lang: "en", xp: 120, lessons: { qwerty: q, azerty: {} }, flags: {} }); };
const code = (s) => Buffer.from(unescape(encodeURIComponent(JSON.stringify(s))), "binary").toString("base64");

test("restore of a v1.1 backup code: chapters move to the new numbers at once", async ({ page }) => {
  await openApp(page, player({ flags: { tour: 1, rev: 1 } }));
  await page.click("#hSettings");
  await page.click("#setImport");
  await page.fill("#setCode", code(v11()));
  await page.click("#setCodeGo");
  await expect(page.locator("#toast")).toContainText("restored");
  const r = await page.evaluate(() => ({ keys: Object.keys(state.lessons.qwerty).map(Number).sort((a, b) => a - b), cur: currentLessonIdx(),
    flags: state.flags, name: state.name, days: Array.isArray(state.days) }));
  expect(r.keys).toEqual([0, 1, 3, 5, 7, 8, 9]);       // the same result as a v1.1 save at page load
  expect(r.cur).toBe(10);
  expect(r.flags).toMatchObject({ rev: 1, tour: 1, days2: 1 });
  expect(r.name).toBe("Old");
  expect(r.days).toBe(true);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("typo.v1")));
  expect(Object.keys(saved.lessons.qwerty).length).toBe(7);
  expect(saved.flags.rev).toBe(1);
});

test("the restore box takes backup codes only: a chapter code does not change the progress", async ({ page }) => {
  await openApp(page, player({ flags: { tour: 1, rev: 1 }, lessons: { qwerty: { 0: { stars: 2, wpm: 20, acc: 96 }, 1: { stars: 1, wpm: 15, acc: 91 } }, azerty: {} } }));
  const cc = await page.evaluate(() => chapterCode("qwerty", 0));
  await page.click("#hSettings");
  await page.click("#setImport");
  await page.fill("#setCode", cc);
  await page.click("#setCodeGo");
  await expect(page.locator("#setCodeMsg")).not.toHaveText("");
  expect(await page.evaluate(() => Object.keys(state.lessons.qwerty).length)).toBe(2);
});
