import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { groups } from "./shards";
import { staticChecks } from "./static";
import { summarizeJob } from "./audit";
import {
  requireBelow,
  runWithinBudget,
  elapsedSetup,
  setupLimit,
  taskLimits,
  restoreCopiedQueue,
  checkJob,
  feedbackStart,
} from "./budget";

test("a budget is strict and missing measurements fail closed", () => {
  expect(() => requireBelow(4.99, 5, "lint")).not.toThrow();
  expect(() => requireBelow(5, 5, "lint")).toThrow();
  expect(() => requireBelow(NaN, 5, "lint")).toThrow();
  expect(() => requireBelow(-1, 5, "lint")).toThrow();
});

test("a fast failing command never becomes a passing timing result", async () => {
  expect(await runWithinBudget(3, [process.execPath, "-e", "process.exit(42)"])).toBe(42);
});

test("a hung command is killed and fails without a retry", async () => {
  expect(await runWithinBudget(0.1, [process.execPath, "-e", "setInterval(() => {}, 1000)"])).toBe(
    124,
  );
});

test("gate setup uses its recorded completion, not delayed API step updates", () => {
  expect(elapsedSetup("2026-11-16T05:27:03Z", "2026-11-16T05:27:09Z")).toBe(6);
  expect(() => elapsedSetup(undefined, "2026-11-16T05:27:09Z")).toThrow();
  expect(() => elapsedSetup("2026-11-16T05:27:09Z", "2026-11-16T05:27:03Z")).toThrow();
});

test("the workflow runs each budgeted task once", () => {
  const workflow = readFileSync(
    resolve(import.meta.dir, "../../.github/workflows/review-checks.yml"),
    "utf8",
  );
  const matrix = workflow
    .match(/task:\s*\[([^\]]+)\]/)?.[1]
    ?.split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  expect(matrix?.sort()).toEqual(Object.keys(taskLimits).sort());
});

test("the canvas model has its own bounded Chromium job", () => {
  expect(taskLimits).toHaveProperty("browser-model", 75);
  expect(taskLimits).toHaveProperty("browser-model-pins", 75);
});

test("every check runs on Linux, where a runner starts in seconds", () => {
  // On 2026-12-22 macOS jobs waited more than 15 min for a runner. Linux WebKit needs
  // CPU drawing: through a software GPU, tests came near the 30 s limit or passed it.
  expect(groups.webkit.shards).toBe(2);
  expect(groups.webkit.env).toEqual({ WEBKIT_SKIA_ENABLE_CPU_RENDERING: "1" });
  expect(setupLimit).toBe(30);
  const workflow = readFileSync(
    resolve(import.meta.dir, "../../.github/workflows/review-checks.yml"),
    "utf8",
  );
  const runners = [...workflow.matchAll(/runs-on: (.+)/g)].map((match) => match[1]);
  expect(new Set(runners)).toEqual(new Set(["ubuntu-24.04"]));
});

test("WebKit saves its browser and system packages before any test can fail", () => {
  const workflow = readFileSync(
    resolve(import.meta.dir, "../../.github/workflows/review-checks.yml"),
    "utf8",
  );
  const webkit = workflow.slice(
    workflow.lastIndexOf("- uses:", workflow.indexOf("id: playwright-webkit")),
  );
  const steps = [
    "uses: actions/cache/restore@",
    "name: Seed browser cache",
    "uses: actions/cache/save@",
    "run: ../scripts/ci/webkit-libs.sh use",
    "name: Run browser tests",
  ].map((step) => webkit.indexOf(step));
  expect(steps).not.toContain(-1);
  expect(steps).toEqual(steps.toSorted((a, b) => a - b));
  // A restore and a save with different paths or keys never hit.
  const caches = [...webkit.matchAll(/path: \|\n(?: +~.+\n)+ +key: .+/g)].map((match) => match[0]);
  expect(caches).toHaveLength(2);
  expect(caches[0]).toBe(caches[1]!);
  expect(caches[0]).toContain("~/.cache/webkit-libs");
});

test("lint has room for slow shared runners", () => {
  // Lint takes 1.2-3.2 s, but busy runners hit exactly 5 s three times on 2026-12-13.
  expect(staticChecks("1").find((check) => check.name === "lint")?.limit).toBe(10);
});

test("a rerun restores the queue time of jobs GitHub copied from an earlier attempt", () => {
  const original = {
    id: 1,
    name: "lint",
    conclusion: "success",
    steps: [],
    created_at: "2026-12-14T05:01:41Z",
    started_at: "2026-12-14T05:01:43Z",
    completed_at: "2026-12-14T05:01:59Z",
  };
  const copied = { ...original, id: 2, created_at: "2026-12-14T05:03:54Z" };
  const rerun = {
    ...original,
    id: 3,
    name: "unit",
    created_at: "2026-12-14T05:03:54Z",
    started_at: "2026-12-14T05:03:56Z",
    completed_at: "2026-12-14T05:04:20Z",
  };
  const [lint, unit] = restoreCopiedQueue([copied, rerun], [original]);
  expect(summarizeJob(lint!).waiting).toBe(2);
  expect(unit).toBe(rerun);
});

test("a copied job without its original attempt still fails closed", () => {
  const copied = {
    id: 2,
    name: "lint",
    conclusion: "success",
    steps: [],
    created_at: "2026-12-14T05:03:54Z",
    started_at: "2026-12-14T05:01:43Z",
    completed_at: "2026-12-14T05:01:59Z",
  };
  const [lint] = restoreCopiedQueue(
    [copied],
    [{ ...copied, id: 1, started_at: "2026-12-14T05:01:40Z" }],
  );
  expect(() => summarizeJob(lint!)).toThrow();
});

test("feedback time counts from the latest attempt", () => {
  expect(
    feedbackStart({ created_at: "2026-12-14T05:01:41Z", run_started_at: "2026-12-14T05:03:53Z" }),
  ).toBe("2026-12-14T05:03:53Z");
  expect(feedbackStart({ created_at: "2026-12-14T05:01:41Z" })).toBe("2026-12-14T05:01:41Z");
});

test("the gate checks that each job ran once, passed, and kept every budget", () => {
  const at = (seconds: number) => new Date(seconds * 1000).toISOString();
  const job = ({ waiting = 2, setup = 24, running = 40, conclusion = "success" } = {}) => {
    const start = waiting;
    const ready = start + setup;
    const end = ready + running;
    const step = (name: string, from: number, to: number) => ({
      name,
      conclusion,
      started_at: at(from),
      completed_at: at(to),
    });
    return {
      id: 1,
      name: "browser-webkit-1",
      conclusion,
      created_at: at(0),
      started_at: at(start),
      completed_at: at(end),
      steps: [
        step("Install browser dependencies", start, ready),
        step("Run browser tests", ready, end),
      ],
    };
  };
  const check = (...jobs: ReturnType<typeof job>[]) => checkJob("browser-webkit-1", jobs);
  expect(() => check(job())).not.toThrow();
  expect(() => check()).toThrow("browser-webkit-1 did not succeed");
  expect(() => check(job(), job())).toThrow("did not succeed");
  expect(() => check(job({ conclusion: "failure" }))).toThrow("did not succeed");
  expect(() => check(job({ conclusion: "cancelled" }))).toThrow("did not succeed");
  expect(() => check(job({ waiting: 16 }))).toThrow("waiting: 16s is not below 10s");
  expect(() => check(job({ setup: 31 }))).toThrow(
    "browser-webkit-1 setup (including browser dependencies): 31s is not below 30s",
  );
  expect(() => check(job({ running: 80 }))).toThrow("execution: 80s is not below 75s");
  expect(() => checkJob("unknown-task", [job()])).toThrow("No execution budget");
});
