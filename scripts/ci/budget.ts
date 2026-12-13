import { spawn } from "node:child_process";
import { summarizeJob } from "./audit";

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

type Job = Parameters<typeof summarizeJob>[0];
export const taskLimits = {
  lint: 10,
  typecheck: 5,
  build: 30,
  unit: 60,
  migration: 60,
  transport: 60,
  "browser-desktop": 75,
  "browser-desktop-2": 75,
  "browser-mobile": 75,
  "browser-mobile-2": 75,
  "browser-themes": 75,
  "browser-themes-2": 75,
  "browser-themes-3": 75,
  "browser-themes-4": 75,
  "browser-model": 75,
  "browser-model-pins": 75,
  "browser-firefox": 75,
  "browser-webkit": 75,
  "browser-webkit-2": 75,
  "browser-webkit-3": 75,
} satisfies Record<string, number>;

export function setupLimitFor(task: string | undefined): number {
  // WebKit also needs Linux system libraries on each fresh Ubuntu runner;
  // installing them took 58-70 s on 2026-12-13 runners.
  return task?.startsWith("browser-webkit") ? 90 : 30;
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
  const [result, run] = await Promise.all([
    readApi<{ total_count: number; jobs: Job[] }>(
      `actions/runs/${id}/jobs?filter=latest&per_page=100`,
    ),
    readApi<{ created_at: string }>(`actions/runs/${id}`),
  ]);
  if (result.total_count > result.jobs.length) throw new Error("Incomplete timing page");
  const task = process.env.CI_TASK;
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
  requireBelow(measured.waiting, 10, `${task} waiting`);
  requireBelow(
    measured.setup,
    setupLimitFor(task),
    `${task} setup (including browser dependencies)`,
  );
  if (mode !== "suite" && !measured.steps.some((step) => step.name.includes("setup-bun")))
    throw new Error("Setup timing is incomplete");
  if (mode === "finish") {
    const limit = taskLimits[task ?? ""];
    if (!limit) throw new Error(`No execution budget for ${task}`);
    requireBelow(measured.running, limit, `${task} execution`);
  }
  if (mode === "suite") {
    for (const name of Object.keys(taskLimits)) {
      const jobs = result.jobs.filter((job) => job.name === name);
      if (jobs.length !== 1 || jobs[0]!.conclusion !== "success")
        throw new Error(`${name} did not succeed`);
      // Recheck finalized step data so delayed API updates cannot undercount work.
      const finished = summarizeJob(jobs[0]!);
      requireBelow(finished.waiting, 10, `${name} final waiting`);
      requireBelow(finished.setup, setupLimitFor(name), `${name} final setup`);
      requireBelow(finished.running, taskLimits[name]!, `${name} final execution`);
    }
    requireBelow((Date.now() - Date.parse(run.created_at)) / 1000, 180, "Full-suite feedback");
  }
  console.log(
    JSON.stringify({
      mode,
      task,
      waiting: measured.waiting,
      setup: measured.setup,
      running: measured.running,
    }),
  );
}
