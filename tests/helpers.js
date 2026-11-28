// Shared helpers for the Typoo smoke tests.
const KEY = "typo.v1"; // tests run at the site root, so the app uses the stable key (in the test browser only)

/** A saved player, as the app stores it. Override fields with `extra`. */
function player(extra = {}) {
  return Object.assign({
    name: "Tester", layout: "qwerty", lang: "en", blind: 0, sound: 0, xp: 0,
    lessons: { qwerty: {}, azerty: {} }, keys: {}, badges: {},
    streak: { count: 0, last: "" }, today: { date: "", secs: 0 }, bestWpm: 0, history: [],
    races: { won: 0, played: 0 }, rainBest: 0, flags: {},
  }, extra);
}

/** Open the app with a saved state (or none, for onboarding).
 *  The result-screen lock is off by default, so tests can go on at once. Pass { resultLock: true } to keep it.
 *  The day welcome pop-up is off by default. Pass { welcome: true } to show it.
 *  The staged reveal of the result screen is off by default (all shows at once). Pass { reveal: true } to keep it.
 *  The home -> run move (logo, KPIs, Keebo) is off by default. Pass { shared: true } to keep it.
 *  The clock says 12:00. Pass { hour: 23 } for quiet hours. */
async function openApp(page, state, opts = {}) {
  if (!opts.resultLock) await page.addInitScript(() => { window.TYPOO_RESULT_LOCK = { keys: 0, clicks: 0 }; });
  if (!opts.reveal) await page.addInitScript(() => { window.TYPOO_REVEAL = false; });
  if (!opts.shared) await page.addInitScript(() => { window.TYPOO_SHARED = false; });   // home -> run move of logo, KPIs, Keebo: pass { shared: true } to keep it
  // Fixed clock: midday, day change at midnight, so tests do not depend on the hour they run (quiet hours 23:00-5:00).
  await page.addInitScript((h) => { window.TYPOO_HOUR = h; window.TYPOO_DAY_START = 0; }, opts.hour ?? 12);
  if (!opts.welcome) await page.addInitScript(() => { window.TYPOO_WELCOME_OFF = true; });   // the day welcome (UX-31) has its own tests
  await page.addInitScript(([k, v]) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      if (v) localStorage.setItem(k, v); else localStorage.removeItem(k);
    }
  }, [KEY, state ? JSON.stringify(state) : ""]);
  await page.goto("/index.html");
}

/** The saved state, read back from localStorage. */
async function saved(page) {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
}

/** Type the full text of the current typing session without mistakes. */
async function typeAll(page) {
  const text = await page.evaluate("S && S.text");
  await page.keyboard.type(text, { delay: 2 });
}

module.exports = { KEY, player, openApp, saved, typeAll };
