import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [["list"], ["json", { outputFile: process.env.NOOK_TEST_REPORT ?? "/tmp/nook-review-20261022/browser-results.json" }]],
  outputDir: process.env.NOOK_TEST_OUTPUT ?? "/tmp/nook-review-20261022/browser-artifacts",
  use: {
    baseURL: "http://127.0.0.1:4179",
    channel: process.env.CI ? undefined : "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    reducedMotion: "reduce",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" } },
  ],
  webServer: {
    command: "bun tools/serve-preview.ts",
    url: "http://127.0.0.1:4179",
    reuseExistingServer: false,
  },
});
