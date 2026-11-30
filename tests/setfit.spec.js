// Settings: in all 4 languages, all text stays inside its box (buttons, labels, rows), at Chromebook and full HD size.
const { test, expect } = require("@playwright/test");
const { player, openApp, typeAll } = require("./helpers");

for (const [w, h] of [[1366, 657], [1920, 1080]]) for (const lang of ["nl", "en", "fr", "it"]) {
  test(`settings text fits its boxes: ${lang} ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openApp(page, player({ lang, flags: { tour: 1, rev: 1 } }));
    await page.click("#hSettings");
    await page.click("#setReset");                 // the long "click again" text
    await page.addStyleTag({ content: "button::before{display:none!important}" });   // the hover ring sits outside the button on purpose
    const bad = await page.evaluate(() => {
      const out = [], body = document.querySelector("#settings .setbody");
      if (body.scrollWidth > body.clientWidth + 1) out.push(`setbody scrolls sideways (${body.scrollWidth} > ${body.clientWidth})`);
      const lim = body.getBoundingClientRect();
      for (const el of document.querySelectorAll("#settings button, #settings label, #settings .seg span, #settings small, #settings td, #settings th, #settings h2, #settings h3, #settings .muted")) {
        if (!el.offsetParent) continue;
        const r = el.getBoundingClientRect(), name = `${el.tagName} "${el.textContent.trim().slice(0, 30)}"`;
        if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth) out.push(`${name}: text ${el.scrollWidth} px in a ${el.clientWidth} px box`);
        if (r.left < lim.left - 1 || r.right > lim.right + 1) out.push(`${name}: outside the panel`);
      }
      return out;
    });
    expect(bad).toEqual([]);
  });
}

test("onboarding: the keyboard names fit their buttons (FR, the longest names)", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await openApp(page, null);
  await page.click("[data-v=fr]");
  await page.addStyleTag({ content: "button::before{display:none!important}" });
  const bad = await page.locator("#obLayout button, #obLayout span").evaluateAll((els) =>
    els.filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => `${e.textContent} ${e.scrollWidth}/${e.clientWidth}`));
  expect(bad).toEqual([]);
});

test("settings: no hover shine on the buttons", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await openApp(page, player({ flags: { tour: 1, rev: 1 } }));
  await page.click("#hSettings");
  await page.evaluate(() => { window.shines = 0; new MutationObserver((m) => m.forEach((x) => x.addedNodes.forEach((n) =>
    { if (n.classList && (n.classList.contains("fx-shine") || n.classList.contains("fx-shring"))) window.shines++; })))
    .observe(document.querySelector("#settings"), { childList: true, subtree: true }); });
  for (const sel of ["#setLang [data-v=fr]", "#setLayout [data-v=uk]", "#setTour", "#setClose"]) {
    await page.mouse.move(0, 0);
    await page.hover(sel);
  }
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.shines)).toBe(0);
});

// Hover shine is off on ❓, ⚙️, the Golden rules controls and the result screen. The 6 rule tiles keep it.
const watchShine = (page) => page.evaluate(() => { window.shines = []; new MutationObserver((m) => m.forEach((x) => x.addedNodes.forEach((n) => {
  if (n.classList && n.classList.contains("fx-shine")) window.shines.push(n.parentElement.closest(".rall") ? "rule" : (n.parentElement.id || n.parentElement.className || "?")); })))
  .observe(document.body, { childList: true, subtree: true }); });
const hoverAll = async (page, sel) => { for (const b of await page.locator(sel).all()) if (await b.isVisible()) { await page.mouse.move(0, 0); await b.hover(); } };

test("no hover shine on ❓, ⚙️ and the Golden rules buttons; the 6 rule tiles keep it", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await openApp(page, player({ flags: { tour: 1, rev: 1 } }));
  await watchShine(page);
  await hoverAll(page, "#hHelp, #hSettings");
  for (let k = 0; k < 3; k++) {                  // the 3 sizes of the rules box
    await hoverAll(page, "#rules .rbtn, #rules .dots button");
    await page.locator('#rules .rbtn[data-r="tip"], #rules .rbtn[data-r="mini"], #rules .rbtn[data-r="all"]').first().click();
  }
  const before = await page.evaluate(() => window.shines.slice());
  expect(before).toEqual([]);
  while (!(await page.locator("#rules .rall").count())) await page.locator('#rules .rbtn[data-r="tip"], #rules .rbtn[data-r="all"]').last().click();
  await hoverAll(page, '#rules .rall [data-go="1"]');
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.shines)).toEqual(["rule"]);
});

test("no hover shine on the result screen buttons", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await openApp(page, player({ flags: { tour: 1, rev: 1 } }));
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  await watchShine(page);
  await hoverAll(page, "#result button");
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.shines)).toEqual([]);
});

test("no hover shine on the tour card buttons", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await openApp(page, player({ flags: { tour: 1, rev: 1 } }));
  await page.click("#hHelp");
  await expect(page.locator("#tour")).toBeVisible();
  await page.click("#tourNext");                 // Back is on
  await watchShine(page);
  await hoverAll(page, "#tourCard button");
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.shines)).toEqual([]);
});
