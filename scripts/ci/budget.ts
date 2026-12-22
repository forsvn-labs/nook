import { spawn } from "node:child_process";
import { summarizeJob, type Job } from "./audit";

export function requireBelow(value: number, limit: number, label: string) {
  if (!Number.isFinite(value) || value < 0 || value >= limit) {
    throw new Error(`${label}: ${value}s is not below ${limit}s`);
  }
}

export function elapsedSetup(start: string | undefined, completed: string | undefined): number {
  const elapsed = (Date.parse(completed ?? "") - Date.parse(start ?? "")) / 1000;
  if (!Number.isFinite(elapsed) || elapsed < 0) throw new Error("Invalid setup timestamps");
  return elapsed;
}

export async function runWithinBudget(limit: number, command: string[]): Promise<number> {
  if (!Number.isFinite(limit) || limit <= 0 || !command.length)
    throw new Error("Invalid command budget");
  const started = performance.now();
  return await new Promise((resolve) => {
    const child = spawn(command[0]!, command.slice(1), { stdio: "inherit", detached: true });
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      if (child.pid) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch (error) {
          // The child can exit between the timer callback and kill.
          if (!(error instanceof Error) || !("code" in error) || error.code !== "ESRCH")
            console.error(error);
        }
      }
    }, limit * 1000);
    child.on("error", (error) => {
      clearTimeout(timer);
      console.error(error);
      resolve(127);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      const elapsed = (performance.now() - started) / 1000;
      console.log(
        `Budget: ${command.join(" ")} — ${elapsed.toFixed(3)}s / <${limit}s, exit ${code}`,
      );
      resolve(expired || elapsed >= limit ? 124 : (code ?? 1));
    });
  });
}

export const taskLimits = {
  static: 30,
  transport: 60,
  "browser-chromium-1": 75,
  "browser-chromium-2": 75,
  "browser-chromium-3": 75,
  "browser-chromium-4": 75,
  "browser-chromium-5": 75,
  "browser-chromium-6": 75,
  "browser-chromium-7": 75,
  "browser-chromium-8": 75,
  "browser-model": 75,
  "browser-model-pins": 75,
  "browser-firefox-1": 75,
  "browser-webkit-1": 75,
  "browser-webkit-2": 75,
  "browser-webkit-3": 75,
} satisfies Record<string, number>;

export const setupLimit = 30;

/**
 * When failed jobs are re-run, GitHub copies the passed jobs into the new attempt
 * with a new created_at but their original start and finish. Restore the original
 * queue time from the attempt that ran them. Unmatched jobs keep their timestamps
 * and still fail the timing check.
 */
export function restoreCopiedQueue<T extends Job>(latest: T[], earlier: Job[]): T[] {
  return latest.map((job) => {
    if (!(Date.parse(job.created_at ?? "") > Date.parse(job.started_at ?? ""))) return job;
    const original = earlier.find(
      (e) =>
        e.name === job.name &&
        e.started_at === job.started_at &&
        e.completed_at === job.completed_at &&
        Date.parse(e.created_at ?? "") <= Date.parse(e.started_at ?? ""),
    );
    return original ? { ...job, created_at: original.created_at } : job;
  });
}

/** A re-run gives feedback from when that attempt started, not from the first attempt. */
export function feedbackStart(run: { created_at: string; run_started_at?: string }): string {
  return run.run_started_at ?? run.created_at;
}

/**
 * In-job budget check. GitHub can list a running job's steps late, so without
 * them only the queue time is checked here; the full-suite gate rechecks setup
 * and execution for every job from finished data.
 */
export function enforceJob(
  task: string,
  measured: { waiting: number; setup: number; running: number },
  stepsListed: boolean,
): "checked" | "deferred" {
  requireBelow(measured.waiting, 10, `${task} waiting`);
  if (!stepsListed) return "deferred";
  requireBelow(measured.setup, setupLimit, `${task} setup (including browser dependencies)`);
  const limit = taskLimits[task];
  if (!limit) throw new Error(`No execution budget for ${task}`);
  requireBelow(measured.running, limit, `${task} execution`);
  return "checked";
}

/**
 * GitHub can list a job's finished steps late. Read again until the data is
 * ready, then return the last read.
 */
export async function readUntil<T>(
  read: () => Promise<T>,
  ready: (value: T) => boolean,
  attempts: number,
  delayMs: number,
): Promise<T> {
  let value = await read();
  for (let attempt = 1; attempt < attempts && !ready(value); attempt++) {
    await Bun.sleep(delayMs);
    value = await read();
  }
  return value;
}

async function readApi<T>(path: string): Promise<T> {
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error("GH_TOKEN is required to measure queue and setup time");
  const response = await fetch(
    `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/${path}`,
    {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    },
  );
  if (!response.ok) throw new Error(`Actions timing read failed: HTTP ${response.status}`);
  return response.json();
}

if (import.meta.main) {
  const [mode, ...args] = Bun.argv.slice(2);
  if (mode === "run") process.exit(await runWithinBudget(Number(args[0]), args.slice(1)));
  if (mode !== "setup" && mode !== "finish" && mode !== "suite")
    throw new Error("Unknown budget mode");
  const id = process.env.GITHUB_RUN_ID;
  if (!id || !process.env.GITHUB_REPOSITORY) throw new Error("Actions context is required");
  const task = process.env.CI_TASK;
  const hasSetup = (jobs: Job[]) =>
    mode === "suite" ||
    jobs.some(
      (job) =>
        job.name === task &&
        job.steps.some((step) => step.name.includes("setup-bun") && step.completed_at),
    );
  const [result, run] = await Promise.all([
    readUntil(
      () =>
        readApi<{ total_count: number; jobs: Job[] }>(
          `actions/runs/${id}/jobs?filter=latest&per_page=100`,
        ),
      (page) => hasSetup(page.jobs),
      // Each read counts toward the job's execution time, so keep waiting short.
      3,
      1000,
    ),
    readApi<{ created_at: string; run_started_at?: string; run_attempt?: number }>(
      `actions/runs/${id}`,
    ),
  ]);
  if (result.total_count > result.jobs.length) throw new Error("Incomplete timing page");
  const earlier: Job[] = [];
  for (let attempt = 1; attempt < (run.run_attempt ?? 1); attempt++) {
    const page = await readApi<{ total_count: number; jobs: Job[] }>(
      `actions/runs/${id}/attempts/${attempt}/jobs?per_page=100`,
    );
    if (page.total_count > page.jobs.length) throw new Error("Incomplete timing page");
    earlier.push(...page.jobs);
  }
  result.jobs = restoreCopiedQueue(result.jobs, earlier);
  const current = result.jobs.filter((job) => job.name === task);
  if (current.length !== 1) throw new Error(`Missing or ambiguous job timing: ${task}`);
  const now = new Date().toISOString();
  const measured = summarizeJob({
    ...current[0]!,
    completed_at: now,
    steps: current[0]!.steps.filter((step) => step.completed_at && step.conclusion !== null),
  });
  // GitHub can publish the current job's completed steps after this command runs.
  // The gate records its own setup completion and counts from job start conservatively.
  if (mode === "suite") {
    measured.setup = elapsedSetup(current[0]!.started_at, process.env.NOOK_SETUP_COMPLETED_AT);
  }
  let check = "checked";
  if (mode === "suite") {
    requireBelow(measured.waiting, 10, `${task} waiting`);
    requireBelow(measured.setup, setupLimit, `${task} setup (including browser dependencies)`);
  } else {
    if (!task) throw new Error("CI_TASK is required");
    check = enforceJob(task, measured, hasSetup(result.jobs));
    if (check === "deferred")
      console.log("GitHub has not listed this job's steps; the full-suite gate checks them.");
  }
  if (mode === "suite") {
    for (const name of Object.keys(taskLimits)) {
      const jobs = result.jobs.filter((job) => job.name === name);
      if (jobs.length !== 1 || jobs[0]!.conclusion !== "success")
        throw new Error(`${name} did not succeed`);
      // Recheck finalized step data so delayed API updates cannot undercount work.
      const finished = summarizeJob(jobs[0]!);
      requireBelow(finished.waiting, 10, `${name} final waiting`);
      requireBelow(finished.setup, setupLimit, `${name} final setup`);
      requireBelow(finished.running, taskLimits[name]!, `${name} final execution`);
    }
    requireBelow((Date.now() - Date.parse(feedbackStart(run))) / 1000, 180, "Full-suite feedback");
  }
  console.log(
    JSON.stringify({
      mode,
      task,
      check,
      waiting: measured.waiting,
      setup: measured.setup,
      running: measured.running,
    }),
  );
}
