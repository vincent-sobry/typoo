// Result screen: staged reveal. Accuracy first, then stars, record, stats, text, tricky keys, Keebo and buttons.
// Any key or tap ends it. Reduced motion shows all at once.
const { test, expect } = require("@playwright/test");
const { player, openApp, typeAll } = require("./helpers");

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
});
test.afterEach(async ({ page }) => {
  expect(page.errors, "no JavaScript errors").toEqual([]);
});

const op = (page, sel) => page.$eval(sel, (e) => +getComputedStyle(e).opacity);

async function toResult(page, opts = { reveal: true }) {
  await openApp(page, player(), opts);
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
}

test("steps come in order: name, text box, tricky keys, Keebo, time, WPM, accuracy, stars, XP bar, +XP, buttons", async ({ page }) => {
  await toResult(page);
  // When does each step show? Read the opacity (or the star class) every frame.
  const first = await page.evaluate(() => new Promise((ok) => {
    const sel = { title: "#rTitle", text: "#rText", weak: "#rWeak", keebo: "#result .botbox", time: "#result .rvT", wpm: "#result .rvW",
      acc: "#result .stat.main", lvl: "#rLvl", gain: "#result .xpgain", btns: "#result .rbtns" };
    const seen = {}, t0 = performance.now(), n = Object.keys(sel).length + 1;
    const f = () => {
      const now = performance.now() - t0;
      for (const [k, s] of Object.entries(sel)) if (seen[k] === undefined && +getComputedStyle($(s), k === "text" ? "::before" : null).opacity > 0.5) seen[k] = now;
      if (seen.stars === undefined && $("#rStars span.on, #rStars span.dim")) seen.stars = now;
      if (Object.keys(seen).length < n && now < 10000) requestAnimationFrame(f); else ok(seen);
    };
    f();
  }));
  const order = ["title", "text", "weak", "keebo", "time", "wpm", "acc", "stars", "lvl", "gain", "btns"];
  for (let i = 1; i < order.length; i++) expect(first[order[i]], order[i] + " after " + order[i - 1]).toBeGreaterThan(first[order[i - 1]]);
  expect(first.btns).toBeLessThan(9000);
  await expect(page.locator("#result")).not.toHaveClass(/reveal/, { timeout: 4000 });
  await expect(page.locator("#rStars span.on").first()).toBeVisible();
  await expect(page.locator("#rNext")).toHaveClass(/glow/);
  await expect(page.locator("#rAcc")).toHaveText("100%");
});

test("XP bar: old value, then the gain slides out from under it with no gap, +XP and the total count up, then both merge", async ({ page }) => {
  await openApp(page, player({ xp: 5 }), { reveal: true });
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  const gain = page.locator("#rLvlGain"), merged = page.locator("#rLvlNew");
  await expect(gain).not.toHaveClass(/go/);
  await expect(merged).not.toHaveClass(/on/);
  await expect(page.locator("#rLvlXp")).toHaveText("5 / 100 XP");          // phase 1: XP before the run
  // The gain starts with its right end exactly at the end of the old bar.
  const geo = await page.evaluate(() => {
    const bar = $("#rLvlBar").getBoundingClientRect(), g = $("#rLvlGain").getBoundingClientRect();
    return { bar: bar.right, gain: g.right };
  });
  expect(Math.abs(geo.bar - geo.gain)).toBeLessThan(1);
  // One recorder for phases 2 and 3. It starts in phase 1, before the gain moves, so a slow machine misses no step.
  const rec = await page.evaluate(() => new Promise((ok) => {
    const g = $("#rLvlBurst"), n = $("#rLvlNew"), gain = $("#rLvlGain");
    const v = new Set(), clips = [], seenA = new Set(), t0 = performance.now(); let after = 0, went = false;
    const f = () => {
      if (gain.classList.contains("go")) { went = true; v.add($("#rXp").textContent + "|" + $("#rLvlXp").textContent); }
      g.getAnimations().forEach((x) => seenA.add(x));
      if ($("#rLvlAfter").getAnimations().length) after++;
      const c = n.style.clipPath; if (c && clips[clips.length - 1] !== c) clips.push(c);
      if (!n.classList.contains("on") && performance.now() - t0 < 20000) requestAnimationFrame(f);
      else ok({ went, xps: [...v], runs: seenA.size, clips, after });
    };
    f();
  }));
  expect(rec.went).toBe(true);                                              // phase 2: the gain slides out
  expect(rec.xps.length).toBeGreaterThan(2);                                // both count up (start, steps, end)
  // 3 yellow bursts: each one starts a glow run and pushes the bar further (its clip gets smaller).
  const burst = rec;
  expect(burst.runs).toBe(3);
  expect(burst.clips.length).toBeGreaterThanOrEqual(3);                     // the bar grows in steps (3 steps after the start)
  const right = burst.clips.map((c) => parseFloat(c.split(" ")[1]));
  for (let i = 1; i < right.length; i++) expect(right[i]).toBeLessThan(right[i - 1]);
  expect(right[right.length - 1]).toBeLessThan(0.5);                                       // the last burst covers the gold gain
  expect(burst.after).toBeGreaterThan(0);                                   // a cyan afterburn
  await expect(merged).toHaveClass(/on/, { timeout: 2000 });                // phase 3
  const end = await page.evaluate(() => ({ g: $("#rLvlGain").getBoundingClientRect().right, n: $("#rLvlNew").getBoundingClientRect().right }));
  expect(Math.abs(end.g - end.n)).toBeLessThan(1);                          // the merged bar ends where the gain ends
  const xp = +(await page.locator("#rXp").textContent()).replace("+", "");
  await expect(page.locator("#rLvlXp")).toHaveText(`${5 + xp} / 100 XP`);  // old + gain = new total
});

test("the card starts empty; the box opens (width, then height), the text flows in, then the errors one by one", async ({ page }) => {
  await openApp(page, player(), { reveal: true });
  await page.click("#mContinue");
  const text = await page.evaluate("S && S.text");
  for (let i = 0; i < text.length; i++) { if (i === 3 || i === 12) await page.keyboard.type(text[i] === "q" ? "z" : "q"); await page.keyboard.type(text[i]); }
  await expect(page.locator("#result")).toBeVisible();
  const log = await page.evaluate(() => new Promise((ok) => {
    const box = $("#rText"), seen = {}, t0 = performance.now(), ms = $$("#rText .ms");
    seen.emptyTitle = +getComputedStyle($("#rTitle")).opacity;
    seen.emptyBox = +getComputedStyle(box, "::before").opacity;
    const f = () => {
      const now = performance.now() - t0;
      for (const c of ["o0", "o1", "o2", "o3"]) if (seen[c] === undefined && box.classList.contains(c)) {
        seen[c] = now; const b = getComputedStyle(box, "::before");
        seen[c + "w"] = parseFloat(b.width); seen[c + "r"] = parseFloat(b.borderTopRightRadius);
        seen[c + "txt"] = Math.max(...$$("#rText .ok, #rText .ms").map((e) => +getComputedStyle(e).opacity));
      }
      ms.forEach((e) => { if (e.classList.contains("e")) seen.minE = Math.min(seen.minE ?? 1, +getComputedStyle(e).opacity); });
      ms.forEach((e, i) => { if (seen["e" + i] === undefined && e.classList.contains("e")) seen["e" + i] = now; });
      if (seen.weak === undefined && $("#rWeak").classList.contains("in")) seen.weak = now;
      if (seen.weak === undefined && now < 8000) requestAnimationFrame(f); else ok({ ...seen, n: ms.length });
    };
    f();
  }));
  expect(log.emptyTitle).toBe(0);                                           // the card starts empty
  expect(log.emptyBox).toBe(0);
  expect(log.o0w).toBeLessThan(50);                                         // a small box first,
  expect(log.o0r).toBe(18);                                                 // with all its round corners
  expect(log.o1).toBeGreaterThan(log.o0);
  expect(log.o2).toBeGreaterThan(log.o1);                                   // width first, then height
  expect(log.o3 - log.o2).toBeGreaterThan(400);                             // the text only when the box is open
  expect(Math.max(log.o0txt, log.o1txt, log.o2txt)).toBe(0);                // no text while the box opens
  expect(log.n).toBe(2);
  expect(log.e0).toBeGreaterThan(log.o3);                                   // errors after the text
  expect(log.e1).toBeGreaterThan(log.e0);                                   // in reading direction
  expect(log.minE).toBe(1);                                                 // no flash: an error letter never fades
  expect(log.weak).toBeGreaterThan(log.e1);                                 // tricky keys after the errors
});

test("tricky keys: hover or hold a key: the key and its mistakes light up", async ({ page }) => {
  await openApp(page, player());
  await page.click("#mContinue");
  const text = await page.evaluate("S && S.text");
  const bad = text[0] === "q" ? "z" : "q";
  await page.keyboard.type(bad);                                            // one mistake on the first letter
  await page.keyboard.type(text, { delay: 2 });
  await expect(page.locator("#result")).toBeVisible();
  const chip = page.locator("#rWeak kbd").first();
  await expect(chip).toHaveText(text[0]);
  await chip.hover();
  await expect(chip).toHaveClass(/hot/);
  await expect(page.locator("#rText .ms.hot")).toHaveCount(1);
  await page.mouse.move(2, 2);
  await expect(chip).not.toHaveClass(/hot/);
  await page.keyboard.down(text[0]);
  await expect(chip).toHaveClass(/hot/);
  await expect(page.locator("#rText .ms.hot")).toHaveCount(1);
  await page.keyboard.up(text[0]);
  await expect(chip).not.toHaveClass(/hot/);
  await expect(page.locator("#result")).toBeVisible();                      // a tricky key is no shortcut
});

test("accuracy counts up from 0", async ({ page }) => {
  await toResult(page);
  const seen = await page.evaluate(() => new Promise((ok) => {
    const v = new Set(), t0 = performance.now();
    const f = () => { v.add($("#rAcc").textContent); if (performance.now() - t0 < 5500) requestAnimationFrame(f); else ok([...v]); };
    f();
  }));
  expect(seen.length).toBeGreaterThan(3);
  expect(seen[seen.length - 1]).toBe("100%");
});

test("a key ends the reveal at once and does not start the next run", async ({ page }) => {
  await openApp(page, player(), { reveal: true, resultLock: true });
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await expect(page.locator("#result")).not.toHaveClass(/reveal/);
  await expect.poll(() => op(page, "#result .rbtns"), { timeout: 1500 }).toBe(1);   // fades in (0.3 s), a slow machine gets time
  await expect(page.locator("#rAcc")).toHaveText("100%");
  await expect(page.locator("#result")).toBeVisible();                     // still on the result
});

test("a tap ends the reveal", async ({ page }) => {
  await toResult(page);
  await page.waitForTimeout(200);
  await page.click("#result .result", { position: { x: 5, y: 5 } });
  await expect(page.locator("#result")).not.toHaveClass(/reveal/);
  await expect(page.locator("#rAcc")).toHaveText("100%");
});

test("reduced motion: all at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await toResult(page);
  await expect(page.locator("#result")).not.toHaveClass(/reveal/);
  expect(await op(page, "#result .rbtns")).toBe(1);
  expect(await op(page, "#rText")).toBe(1);
  await expect(page.locator("#rAcc")).toHaveText("100%");
});

test("the shown accuracy rounds down: a failed run at 89.6% shows 89%", async ({ page }) => {
  await openApp(page, player());
  await page.evaluate(() => showResult({ title: "T", stars: 0, res: { acc: 89.6, wpm: 20, secs: 30, miss: {} }, xp: 0, msg: "", retry: () => {}, next: null }));
  await expect(page.locator("#rAcc")).toHaveText("89%");
});

test("the result shows over the blurred run; the run is back when it starts again", async ({ page }) => {
  await openApp(page, player());
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  await expect(page.locator("#result")).toHaveClass(/over/);
  const run = page.locator("#type");
  await expect(run).toHaveClass(/behind/);
  await expect(run).toBeVisible();
  expect(await run.evaluate((e) => getComputedStyle(e).filter)).toContain("blur");
  expect(await run.evaluate((e) => e.inert)).toBe(true);                    // no clicks or focus behind the card
  await page.click("#rRetry");
  await expect(run).toHaveClass(/on/);
  await expect(run).not.toHaveClass(/behind/);
  await expect(page.locator("#result")).toBeHidden();
});

test("a chapter result has no goal line and no Enter hint", async ({ page }) => {
  await toResult(page, {});
  await expect(page.locator("#rNeed")).toBeHidden();
  await expect(page.locator("#result")).not.toContainText("For ★");
  await expect(page.locator("#result")).not.toContainText("Press Enter");
});

test("a level-up does not make the card jump: its space is there from the start", async ({ page }) => {
  await openApp(page, player({ xp: 95 }), { reveal: true });
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  const box = () => page.locator("#result .result").boundingBox();
  const a = await box();
  await expect(page.locator("#rLvlUp")).toBeHidden();
  await expect(page.locator("#rLvlUp")).toBeVisible({ timeout: 12000 });   // the level-up card shows
  await page.waitForTimeout(700);
  const b = await box();
  expect(Math.abs(b.y - a.y)).toBeLessThan(1);
  expect(Math.abs(b.height - a.height)).toBeLessThan(1);
});

test("layout: the text box, the KPI row and the XP bar section have the same width", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await openApp(page, player());
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  const w = async (s) => (await page.locator(s).boundingBox()).width;
  const kpi = await w("#result .rstats");
  expect(Math.abs((await w("#rText")) - kpi)).toBeLessThan(1);
  expect(Math.abs((await w("#rLvl")) - kpi)).toBeLessThan(1);
  const pad = await page.$eval("#rText", (e) => parseFloat(getComputedStyle(e).paddingTop));
  expect(pad).toBeGreaterThanOrEqual(16);                                   // white space around the text
});

test("a long text shows in full, with no scroll bar: the box and the card get wider", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await openApp(page, player());
  await page.evaluate(() => {
    const text = Array.from({ length: 70 }, (_, i) => ["the", "lake", "shines", "as", "a", "quiet", "fox", "jumps"][i % 8]).join(" ");
    showResult({ title: "Long", stars: 1, res: { acc: 95, wpm: 20, secs: 60, miss: { e: 2 }, typed: { text, wrong: { 5: 1 } } }, xp: 30, msg: "hi", retry: () => {}, next: null });
  });
  await expect(page.locator("#result .result")).toHaveClass(/wide/);
  const box = await page.$eval("#rText", (e) => ({ sh: e.scrollHeight, ch: e.clientHeight, ov: getComputedStyle(e).overflowY }));
  expect(box.sh).toBeLessThanOrEqual(box.ch + 1);                          // all text is inside the box
  expect(box.ov).toBe("visible");                                           // no scroll bar
  expect((await page.locator("#result .result").boundingBox()).width).toBeGreaterThan(700);
});

test("the stars are not there at the start; they come after the KPI row; tricky keys one by one", async ({ page }) => {
  await openApp(page, player(), { reveal: true });
  await page.click("#mContinue");
  const text = await page.evaluate("S && S.text");
  for (let i = 0; i < text.length; i++) {
    if (i === 3 || i === 12) await page.keyboard.type(text[i] === "q" ? "z" : "q");
    if (i === 8) await page.keyboard.type(text[i] === " " ? "x" : " ");
    await page.keyboard.type(text[i]);
  }
  await expect(page.locator("#result")).toBeVisible();
  const log = await page.evaluate(() => new Promise((ok) => {
    const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
    const seen = { stars0: +getComputedStyle(q("#rStars")).opacity }, t0 = performance.now(), tk = qa("#rWeak .tk");
    const f = () => {
      const now = performance.now() - t0;
      tk.forEach((e, i) => { if (seen["tk" + i] === undefined && e.classList.contains("in")) seen["tk" + i] = now; });
      if (seen.acc === undefined && q("#result .stat.main").classList.contains("in")) seen.acc = now;
      if (seen.stars === undefined && q("#rStars").classList.contains("in")) seen.stars = now;
      if (seen.stars === undefined && now < 12000) requestAnimationFrame(f); else ok({ ...seen, n: tk.length });
    };
    f();
  }));
  expect(log.stars0).toBe(0);                                               // no small stars at the start
  expect(log.stars - log.acc).toBeGreaterThan(600);                         // after the accuracy count-up
  expect(log.n).toBeGreaterThan(1);
  expect(log.tk1 - log.tk0).toBeGreaterThan(150);                           // one by one
});

test("no XP gain: no bursts on the XP bar", async ({ page }) => {
  await openApp(page, player({ xp: 5 }), { reveal: true });
  await page.evaluate(() => showResult({ title: "Zero", stars: 1, res: { acc: 95, wpm: 20, secs: 60, miss: {} }, xp: 0, msg: "hi", retry: () => {}, next: null }));
  await expect(page.locator("#result")).toBeVisible();
  const n = await page.evaluate(() => new Promise((ok) => {
    const seen = new Set(), t0 = performance.now();
    const f = () => {
      $("#rLvlBurst").getAnimations().forEach((a) => seen.add(a));
      if ($("#rLvlNew").classList.contains("burn")) seen.add("burn");
      if ($("#result").classList.contains("reveal") && performance.now() - t0 < 12000) requestAnimationFrame(f); else ok(seen.size);
    };
    f();
  }));
  expect(n).toBe(0);
  await expect(page.locator("#rXp")).toHaveText("+0");
});

test("a 2nd result: the text of the box never fades out; it only comes in when the box is open", async ({ page }) => {
  await openApp(page, player({ xp: 5 }), { reveal: true });
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).not.toHaveClass(/reveal/, { timeout: 15000 });
  await page.click("#rRetry");
  const text = await page.evaluate("S && S.text");
  await page.keyboard.type(text.slice(0, -1), { delay: 2 });
  await page.evaluate(() => {
    window.OPS = []; const t0 = performance.now();
    const f = () => { const e = $("#rText .ok"); if (screen === "result" && e) OPS.push([+getComputedStyle(e).opacity, $("#rText").classList.contains("o3")]); if (performance.now() - t0 < 1500) requestAnimationFrame(f); };
    f();
  });
  await page.keyboard.type(text.slice(-1));
  await page.waitForTimeout(1600);
  const ops = await page.evaluate("OPS");
  expect(ops.length).toBeGreaterThan(10);
  expect(ops.filter(([o, open]) => !open && o > 0)).toEqual([]);          // no old text, no fade out
});

test("XP bar: it grows from 0 first; each burst glow starts at the left end and stops at the new front", async ({ page }) => {
  await openApp(page, player({ xp: 30 }), { reveal: true });
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  const rec = await page.evaluate(() => new Promise((ok) => {
    const bar = $("#rLvlBar"), g = $("#rLvlBurst"), track = $("#rLvl .bar"), widths = [], starts = [], ends = [], seen = new Set(), t0 = performance.now();
    let grown = 0;
    const f = () => {
      if ($("#rLvl").classList.contains("in")) widths.push(bar.getBoundingClientRect().width);
      if ($("#rLvlGain").classList.contains("go") && !grown) grown = bar.getBoundingClientRect().width;
      g.getAnimations().forEach((a) => { if (!seen.has(a)) { seen.add(a); const kf = a.effect.getKeyframes();
        starts.push(new DOMMatrix(kf[0].transform).m41 + 0.75 * g.offsetWidth); ends.push(new DOMMatrix(kf[kf.length - 1].transform).m41 + 0.75 * g.offsetWidth); } });
      if (!$("#rLvlNew").classList.contains("on") && performance.now() - t0 < 20000) requestAnimationFrame(f);
      else ok({ widths, grown, starts, ends, w: track.clientWidth, front: $("#rLvlNew").getBoundingClientRect().width });
    };
    f();
  }));
  expect(rec.widths[0]).toBeLessThan(rec.grown / 2);                         // starts (near) empty
  expect(rec.grown).toBeGreaterThan(0.25 * rec.w);                          // 30 XP of 100: grown before the gain
  expect(rec.starts.length).toBe(3);
  rec.starts.forEach((x) => expect(Math.abs(x)).toBeLessThan(1));            // the glow head starts at the left end
  for (let i = 1; i < 3; i++) expect(rec.ends[i]).toBeGreaterThan(rec.ends[i - 1]);   // and stops at the next front
  expect(Math.abs(rec.ends[2] - rec.front)).toBeLessThan(2);                 // the last one at the end of the new bar
});

test("XP bursts crescendo (dev switch): each burst faster and brighter, the last one ends in a flash", async ({ page }) => {
  await openApp(page, player({ xp: 30 }), { reveal: true });
  expect(await page.evaluate("REVEAL.cresc")).toBe(false);                  // off outside the dev menu
  await page.evaluate(() => { REVEAL.cresc = true; });
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  const rec = await page.evaluate(() => new Promise((ok) => {
    const g = $("#rLvlBurst"), bar = $("#rLvl .bar"), seen = new Set(), runs = [], flash = new Set(), t0 = performance.now();
    const f = () => {
      g.getAnimations().forEach((a) => { if (!seen.has(a)) { seen.add(a); runs.push({ d: a.effect.getTiming().duration, light: parseFloat(g.style.filter.slice(11)) || 1, w: g.offsetWidth }); } });
      bar.getAnimations().forEach((a) => flash.add(a));
      if (!$("#rLvlNew").classList.contains("on") && performance.now() - t0 < 20000) requestAnimationFrame(f);
      else ok({ runs, flash: flash.size, filter: g.style.filter });
    };
    f();
  }));
  expect(rec.runs.length).toBe(3);
  for (let i = 1; i < 3; i++) {
    expect(rec.runs[i].d).toBeLessThan(rec.runs[i - 1].d);                  // faster
    expect(rec.runs[i].light).toBeGreaterThan(rec.runs[i - 1].light);        // brighter
    expect(rec.runs[i].w).toBeGreaterThan(rec.runs[i - 1].w);                // longer glow
  }
  expect(rec.flash).toBe(1);                                                // one flash, after the last burst
  expect(rec.filter).toBe("");                                              // reset after the bursts
});

test("cyan afterburn off (dev switch): the bursts still step, no cyan run to the end of the bar", async ({ page }) => {
  await openApp(page, player({ xp: 30 }), { reveal: true });
  expect(await page.evaluate("REVEAL.after")).toBe(true);                   // on outside the dev menu
  await page.evaluate(() => { REVEAL.after = false; });
  await page.click("#mContinue");
  await typeAll(page);
  await expect(page.locator("#result")).toBeVisible();
  const rec = await page.evaluate(() => new Promise((ok) => {
    const g = $("#rLvlBurst"), seen = new Set(), t0 = performance.now(); let after = 0;
    const f = () => {
      g.getAnimations().forEach((a) => seen.add(a));
      after += $("#rLvlAfter").getAnimations().length;
      if (!$("#rLvlNew").classList.contains("on") && performance.now() - t0 < 20000) requestAnimationFrame(f); else ok({ runs: seen.size, after });
    };
    f();
  }));
  expect(rec.runs).toBe(3);
  expect(rec.after).toBe(0);
});
