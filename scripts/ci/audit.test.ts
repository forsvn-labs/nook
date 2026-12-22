import { expect, test } from "bun:test";
import { percentile, summarizeJob, feedbackSeconds } from "./audit";

test("nearest-rank percentiles do not interpolate a small sample", () => {
  expect(percentile([4, 1, 3, 2], 0.5)).toBe(2);
  expect(percentile([4, 1, 3, 2], 0.95)).toBe(4);
  expect(percentile([], 0.95)).toBeNull();
});

const at = (seconds: number) => new Date(seconds * 1000).toISOString();
test("feedback includes dispatch time and parallel jobs are not added together", () => {
  expect(feedbackSeconds(at(0), [{ completed_at: at(20) }, { completed_at: at(35) }])).toBe(35);
  expect(feedbackSeconds(at(0), [])).toBeNull();
  expect(feedbackSeconds(at(0), [{ completed_at: at(20) }, {}])).toBeNull();
});
test("classifies every browser installation variant as setup and keeps unaccounted time", () => {
  const result = summarizeJob({
    id: 1,
    name: "checks",
    conclusion: "failure",
    created_at: at(0),
    started_at: at(2),
    completed_at: at(40),
    steps: [
      {
        name: "Run bunx playwright install --with-deps chromium",
        conclusion: "success",
        started_at: at(3),
        completed_at: at(23),
      },
      { name: "Run bun test", conclusion: "failure", started_at: at(24), completed_at: at(30) },
      {
        name: "Run bun run build",
        conclusion: "skipped",
        started_at: at(30),
        completed_at: at(30),
      },
    ],
  });
  expect(result).toMatchObject({ waiting: 2, setup: 20, running: 6, overhead: 12, total: 40 });
});

test("missing timestamps and cancelled jobs cannot silently become zero-duration successes", () => {
  expect(() =>
    summarizeJob({ id: 2, name: "checks", conclusion: "cancelled", steps: [] }),
  ).toThrow();
});

test("native browser provisioning is setup, not test execution", () => {
  const result = summarizeJob({
    id: 3,
    name: "browser",
    conclusion: "success",
    created_at: at(0),
    started_at: at(2),
    completed_at: at(30),
    steps: [
      {
        name: "Install browser dependencies",
        conclusion: "success",
        started_at: at(3),
        completed_at: at(23),
      },
    ],
  });
  expect(result.setup).toBe(20);
  expect(result.running).toBe(0);
});

test("the one-time cache seed is overhead, but the browser install stays in setup", () => {
  const result = summarizeJob({
    id: 4,
    name: "browser-webkit-1",
    conclusion: "success",
    created_at: at(0),
    started_at: at(2),
    completed_at: at(60),
    steps: [
      {
        name: "Seed browser cache",
        conclusion: "success",
        started_at: at(2),
        completed_at: at(32),
      },
      {
        name: "Install browser dependencies",
        conclusion: "success",
        started_at: at(32),
        completed_at: at(45),
      },
      {
        name: "Run browser tests",
        conclusion: "success",
        started_at: at(45),
        completed_at: at(60),
      },
    ],
  });
  expect(result).toMatchObject({ setup: 13, running: 15, overhead: 30 });
});
