// Smoke tests for Typoo. Run: npm ci && npx playwright install chromium && npm test
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "tests",
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "off",
    // Local cloud sessions have Chromium at this path. CI installs its own.
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  // The low-end CPU test measures time, so it runs alone: after all other tests, in 1 worker (tests in 1 file run in order).
  projects: [
    { name: "smoke", testIgnore: /perf\.spec\.js$/ },
    { name: "perf", testMatch: /perf\.spec\.js$/, dependencies: ["smoke"] },
  ],
  webServer: {
    command: "node tests/serve.js 4173",
    url: "http://127.0.0.1:4173/index.html",
    reuseExistingServer: !process.env.CI,
  },
});
