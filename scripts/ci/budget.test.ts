import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { staticChecks } from "./static";
import { summarizeJob } from "./audit";
import {
  requireBelow,
  runWithinBudget,
  elapsedSetup,
  setupLimit,
  taskLimits,
  restoreCopiedQueue,
  readUntil,
  enforceJob,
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

test("full-suite task budgets require every Playwright project", () => {
  const config = readFileSync(resolve(import.meta.dir, "../../app/playwright.config.ts"), "utf8");
  const projectsBlock = config.slice(config.indexOf("projects:"), config.indexOf("webServer:"));
  const projects = [...projectsBlock.matchAll(/name:\s*"([^"]+)"/g)].map((match) => match[1]!);
  expect(projects.length).toBeGreaterThanOrEqual(4);
  for (const project of projects) {
    expect(taskLimits).toHaveProperty(`browser-${project}`);
  }
  const workflow = readFileSync(
    resolve(import.meta.dir, "../../.github/workflows/review-checks.yml"),
    "utf8",
  );
  for (const task of Object.keys(taskLimits)) {
    expect(workflow).toContain(task);
  }
});

const themeShards = ["browser-themes", "browser-themes-2", "browser-themes-3", "browser-themes-4"];

test("the full-suite gate requires every desktop and phone theme shard", () => {
  // Each theme adds about 27 s of Chromium work, so one job exceeded 60 s at 4 themes.
  for (const task of themeShards) expect(taskLimits).toHaveProperty(task, 75);
  const workflow = readFileSync(
    resolve(import.meta.dir, "../../.github/workflows/review-checks.yml"),
    "utf8",
  );
  expect(workflow).toContain('--shard="${shard}/' + themeShards.length + '"');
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

test("WebKit runs in one macOS job with the standard setup budget", () => {
  // Linux WebKit paints in software: 50 shadowed cards took about 7 s per frame
  // on 2 CPUs, so the same tests needed three Linux jobs and still timed out.
  expect(taskLimits).toHaveProperty("browser-webkit", 75);
  expect(Object.keys(taskLimits).filter((task) => task.startsWith("browser-webkit"))).toEqual([
    "browser-webkit",
  ]);
  expect(setupLimit).toBe(30);
  const workflow = readFileSync(
    resolve(import.meta.dir, "../../.github/workflows/review-checks.yml"),
    "utf8",
  );
  expect(workflow).toContain(
    "runs-on: ${{ matrix.task == 'browser-webkit' && 'macos-15' || 'ubuntu-24.04' }}",
  );
  expect(workflow).toContain("webkit) args=(--project=webkit) ;;");
});

test("macOS WebKit restores Playwright from the folder Playwright uses there", () => {
  // On macOS Playwright stores browsers in ~/Library/Caches, so a ~/.cache key never
  // hit, and each run downloaded WebKit again: setup reached 31 s on 2026-12-14.
  const workflow = readFileSync(
    resolve(import.meta.dir, "../../.github/workflows/review-checks.yml"),
    "utf8",
  );
  const webkit = workflow.slice(
    workflow.lastIndexOf("- uses:", workflow.indexOf("id: playwright-webkit")),
  );
  expect(webkit).toContain("path: ~/Library/Caches/ms-playwright");
  // A cold download breaks the setup budget, so a post-job save never ran and main
  // never got the cache. Save right after the install, before the budget check.
  expect(webkit).toContain("uses: actions/cache/restore@");
  expect(webkit).toContain("uses: actions/cache/save@");
  expect(webkit).toContain(
    "if: matrix.task == 'browser-webkit' && steps.playwright-webkit.outputs.cache-hit != 'true'",
  );
});

test("desktop and phone tests each split across two required jobs", () => {
  // 45 tests per viewport took 42-59 s of a 60 s budget in one job.
  for (const viewport of ["desktop", "mobile"]) {
    expect(taskLimits).toHaveProperty(`browser-${viewport}`, 75);
    expect(taskLimits).toHaveProperty(`browser-${viewport}-2`, 75);
  }
  const workflow = readFileSync(
    resolve(import.meta.dir, "../../.github/workflows/review-checks.yml"),
    "utf8",
  );
  expect(workflow).toContain('--project="$viewport" --grep-invert "$themes" --shard="${shard}/2"');
});

test("lint has room for slow shared runners", () => {
  // Lint takes 1.2-3.2 s, but busy runners hit exactly 5 s three times on 2026-12-13.
  expect(staticChecks("1").find((check) => check.name === "lint")?.limit).toBe(10);
  const workflow = readFileSync(
    resolve(import.meta.dir, "../../.github/workflows/review-checks.yml"),
    "utf8",
  );
  expect(workflow).toContain("budget.ts run 10 bun run lint");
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

test("the budget reads GitHub again until it publishes the setup steps", async () => {
  // A 1 s build job ran its budget check before GitHub listed setup-bun (2026-12-14).
  const pages = [[], [], ["Run oven-sh/setup-bun"]];
  let reads = 0;
  const result = await readUntil(
    async () => pages[reads++]!,
    (names) => names.length > 0,
    5,
    0,
  );
  expect(result).toEqual(["Run oven-sh/setup-bun"]);
  expect(reads).toBe(3);
});

test("the budget still fails when GitHub never publishes the setup steps", async () => {
  let reads = 0;
  const result = await readUntil(
    async () => {
      reads++;
      const none: string[] = [];
      return none;
    },
    (names) => names.length > 0,
    3,
    0,
  );
  expect(result).toEqual([]);
  expect(reads).toBe(3);
});

test("a job check defers setup and execution to the full-suite gate when GitHub lists no steps yet", () => {
  // browser-desktop ran its check 24 s after setup-bun, and GitHub still had not
  // listed the step after 14 s of reads (2026-12-14). The full-suite gate rechecks
  // every job's setup and execution from finished data.
  const stale = { waiting: 2, setup: 0, running: 0 };
  expect(enforceJob("browser-desktop", stale, false)).toBe("deferred");
  expect(() => enforceJob("browser-desktop", { ...stale, waiting: 16 }, false)).toThrow(
    "browser-desktop waiting: 16s is not below 10s",
  );
});

test("a job check enforces setup and execution once GitHub lists its steps", () => {
  const done = { waiting: 2, setup: 24, running: 40 };
  expect(enforceJob("browser-webkit", done, true)).toBe("checked");
  expect(() => enforceJob("browser-webkit", { ...done, setup: 31 }, true)).toThrow(
    "browser-webkit setup (including browser dependencies): 31s is not below 30s",
  );
  expect(() => enforceJob("browser-webkit", { ...done, running: 80 }, true)).toThrow(
    "browser-webkit execution: 80s is not below 75s",
  );
  expect(() => enforceJob("unknown-task", done, true)).toThrow("No execution budget");
});
