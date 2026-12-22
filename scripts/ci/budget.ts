import { spawn } from "node:child_process";
import { summarizeJob, type Job } from "./audit";

export function requireBelow(value: number, limit: number, label: string) {
  if (!Number.isFinite(value) || value < 0 || value >= limit) {
    throw new Error(`${label}: ${value}s is not below ${limit}s`);
  }
}

export function elapsedSetup(start: string | undefined, completed: string | undefined): number {
  const elapsed = (Date.parse(completed ?? "") - Date.parse(start ?? "")) / 1000;
  if (!Number.isFinite(elapsed) || elapsed < 0) throw new Error("Invalid job timestamps");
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
  "browser-webkit-4": 75,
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

/** Checks one finished job: it ran once, it passed, and it kept each budget. */
export function checkJob(name: string, jobs: Job[]) {
  if (jobs.length !== 1 || jobs[0]!.conclusion !== "success")
    throw new Error(`${name} did not succeed`);
  const limit = taskLimits[name];
  if (!limit) throw new Error(`No execution budget for ${name}`);
  const finished = summarizeJob(jobs[0]!);
  requireBelow(finished.waiting, 10, `${name} waiting`);
  requireBelow(finished.setup, setupLimit, `${name} setup (including browser dependencies)`);
  requireBelow(finished.running, limit, `${name} execution`);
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
  if (mode !== "suite") throw new Error("Unknown budget mode");
  const id = process.env.GITHUB_RUN_ID;
  if (!id || !process.env.GITHUB_REPOSITORY) throw new Error("Actions context is required");
  const task = process.env.CI_TASK;
  const [result, run] = await Promise.all([
    readApi<{ total_count: number; jobs: Job[] }>(
      `actions/runs/${id}/jobs?filter=latest&per_page=100`,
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
  const waiting = elapsedSetup(current[0]!.created_at, current[0]!.started_at);
  // GitHub can publish the gate's own completed steps after this command runs, so the
  // gate records its setup completion and counts from job start conservatively.
  const setup = elapsedSetup(current[0]!.started_at, process.env.NOOK_SETUP_COMPLETED_AT);
  requireBelow(waiting, 10, `${task} waiting`);
  requireBelow(setup, setupLimit, `${task} setup`);
  for (const name of Object.keys(taskLimits))
    checkJob(
      name,
      result.jobs.filter((job) => job.name === name),
    );
  requireBelow((Date.now() - Date.parse(feedbackStart(run))) / 1000, 180, "Full-suite feedback");
  console.log(JSON.stringify({ mode, task, waiting, setup }));
}
