# Typoo ⌨️ · Learn to touch type

A free web app that teaches teens to type blind with all ten fingers.
It is one file (`index.html`). It needs no install, no account and no server.

## Features

- **38 chapters in 6 stages**: Home Row → Top Row → Bottom Row → Capitals & Sentences → Numbers → Speed Lab. A review chapter follows each chapter with new letters.
- **Five keyboards**: Belgian and French (AZERTY), Dutch, Italian and British (QWERTY). "Dutch" is the US QWERTY layout, the common keyboard in the Netherlands. QWERTY and AZERTY each have their own chapter order. The app detects the keyboard.
- **Four languages: Dutch, English, French and Italian.** The player picks the language at the first start, and can change it in Settings. One language for all screens, Keebo and all typing texts. A letter with an accent (é, à, ç) also takes its base letter, so French and Italian texts work on every keyboard.
- **Keebo the robot coach** gives tips, cheers and corrections.
- **Accuracy first**: a chapter passes at 90% accuracy. The stars are at 90%, 96% and 98% plus the target speed.
- **Gamification**: XP and levels, 1–3 stars per chapter, daily goal (10 min), day streak with a freeze, 24 badges (the WPM badges need 95%+ accuracy).
- **Daily flow**: a welcome opens the day with a 1-minute warm-up. After the daily goal, new chapters wait until the next day.
- **Daily sentence**: one new sentence each day. The record goes by accuracy first, WPM breaks a tie.
- **Race Keebo**: a typing race against the bot.
- **Word Rain**: an arcade game. Type the falling words before they land.
- **Word Marathon**: a word ladder from 2 to 15 letters, then a boss word. Stay ahead of Keebo.
- **Lingo**: guess the word. The first letter is given.
- **Booster**: play a chapter again for more stars.
- **Smart Practice and Custom Letters**: drills with your weakest keys, or with keys you pick.
- **Game levels**: Fun, Normal and Super Challenge.
- **Blind mode**: hide the key labels, or hide the full keyboard.
- **Backup code**: copy progress and restore it on another device.

## Teaching method

1. Fingers start on the home row. The bumps on F and J are the anchor.
2. Two new keys per chapter, then a review chapter with all keys met so far.
3. An on-screen keyboard and hands show which finger to use. Each finger has its own colour.
4. A wrong key stops the cursor. The learner must type the correct key. This trains accuracy.
5. A chapter passes at 90% accuracy. Speed only matters for the 3rd star.
6. Short daily sessions, with a streak, build the habit.

## Use the app

Open https://vincent-sobry.github.io/typoo/ in a browser. Progress is saved in the browser (local storage). Nothing is sent to a server.

## Tests

Smoke tests use Playwright (Chromium). GitHub Actions runs them on each pull request to `dev` and `main`.

1. `npm ci`
2. `npx playwright install chromium`
3. `npm test`

The tests cover onboarding, saved progress from older versions, chapters, all games, the result screen, settings, the four languages, the keyboards and the dev test menu.

### Chromebook checks

1. **Size budget:** `node tests/size.js` fails when `index.html` is over 1 MB. It prints the raw and gzip size.
2. **Low-end CPU:** `tests/perf.spec.js` slows the CPU down 4x and types in a chapter, with sliding text and in Word Marathon. Limits: key latency p95 100 ms and max 250 ms, longest task 200 ms, longest frame gap 400 ms. Set `PERF_CPU=6` to test with a 6x slower CPU.


## Licence

Copyright © 2026 Vincent Sobry. All rights reserved. You can read the code and use the app. You need written permission to copy, change or distribute it. See [LICENSE](LICENSE).
