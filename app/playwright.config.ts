import { defineConfig, devices } from "@playwright/test";
import { availableParallelism } from "node:os";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  workers: Math.min(8, availableParallelism()),
  retries: 0,
  timeout: 30_000,
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile:
          process.env.NOOK_TEST_REPORT ?? "/tmp/nook-review-20261022/browser-results.json",
      },
    ],
  ],
  outputDir: process.env.NOOK_TEST_OUTPUT ?? "/tmp/nook-review-20261022/browser-artifacts",
  use: {
    baseURL: "http://127.0.0.1:4179",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    reducedMotion: "reduce",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], channel: process.env.CI ? undefined : "chrome" },
    },
    {
      name: "firefox",
      grep: /barrier|snapshots|reload|quota|rollback|overlapping|missing original|slow import/,
      use: { ...devices["Desktop Firefox"], channel: undefined },
    },
    {
      name: "webkit",
      grep: /barrier|snapshots|reload|quota|rollback|overlapping|missing original|slow import/,
      use: { ...devices["Desktop Safari"], channel: undefined },
    },
    {
      name: "mobile",
      use: {
        ...devices["Pixel 7"],
        channel: process.env.CI ? undefined : "chrome",
        defaultBrowserType: "chromium",
      },
    },
  ],
  webServer: {
    command: "bun tools/serve-preview.ts",
    url: "http://127.0.0.1:4179",
    reuseExistingServer: false,
  },
});
