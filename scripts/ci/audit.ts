import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

type Step = { name: string; conclusion: string | null; started_at?: string; completed_at?: string };
export type Job = Step & { id: number; created_at?: string; steps: Step[] };
type Run = { id: number; conclusion: string | null; created_at: string; run_attempt: number };

export function percentile(values: number[], rank: number): number | null {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted.length ? sorted[Math.ceil(sorted.length * rank) - 1]! : null;
}

function seconds(start?: string, end?: string): number {
  const value = (Date.parse(end ?? "") - Date.parse(start ?? "")) / 1000;
  if (!Number.isFinite(value) || value < 0) throw new Error("Missing or invalid timestamps");
  return value;
}

export function feedbackSeconds(created: string, jobs: { completed_at?: string }[]) {
  if (!jobs.length || jobs.some((job) => !job.completed_at)) return null;
  return Math.max(...jobs.map((job) => seconds(created, job.completed_at)));
}

export function summarizeJob(job: Job) {
  const waiting = seconds(job.created_at, job.started_at);
  const elapsed = seconds(job.started_at, job.completed_at);
  let setup = 0,
    running = 0;
  const steps = job.steps
    .filter((s) => s.conclusion !== "skipped")
    .map((step) => {
      const duration = seconds(step.started_at, step.completed_at);
      const isSetup =
        /^(Set up job|Initialize containers|Pull browser image|Install browser dependencies|Run actions\/checkout|Run oven-sh\/setup-bun|Run actions\/cache|Run bun install|Run bunx playwright install)/.test(
          step.name,
        );
      // The cache seed runs once for each browser version, not on each run.
      const isOverhead =
        /^(Post |Seed browser cache|Complete job|Stop containers|Run actions\/upload-artifact)/.test(
          step.name,
        );
      if (isSetup) setup += duration;
      else if (!isOverhead) running += duration;
      return { name: step.name, conclusion: step.conclusion, seconds: duration };
    });
  return {
    id: job.id,
    name: job.name,
    conclusion: job.conclusion,
    waiting,
    setup,
    running,
    overhead: elapsed - setup - running,
    total: elapsed + waiting,
    runnerSeconds: elapsed,
    steps,
  };
}

async function api<T>(endpoint: string): Promise<T> {
  const command = Bun.spawn(["gh", "api", endpoint], { stdout: "pipe", stderr: "inherit" });
  const body = await new Response(command.stdout).text();
  if ((await command.exited) !== 0) throw new Error(`GitHub read failed: ${endpoint}`);
  return JSON.parse(body);
}

if (import.meta.main) {
  const repo = Bun.argv[2] ?? "forsvn-labs/nook";
  const out = resolve(Bun.argv[3] ?? "/tmp/nook-ci-audit");
  await mkdir(out, { recursive: true });
  const runs: Run[] = [];
  for (let page = 1; runs.length < 150; page++) {
    const result = await api<{ workflow_runs: Run[] }>(
      `repos/${repo}/actions/runs?per_page=100&page=${page}`,
    );
    runs.push(...result.workflow_runs.slice(0, 150 - runs.length));
    if (result.workflow_runs.length < 100) break;
  }
  const raw: { run: Run; jobs: Job[] }[] = [];
  for (let offset = 0; offset < runs.length; offset += 4) {
    const batch = await Promise.all(
      runs.slice(offset, offset + 4).map(async (run) => {
        const jobs: Job[] = [];
        for (let page = 1; ; page++) {
          const result = await api<{ jobs: Job[] }>(
            `repos/${repo}/actions/runs/${run.id}/jobs?per_page=100&filter=all&page=${page}`,
          );
          jobs.push(...result.jobs);
          if (result.jobs.length < 100) break;
        }
        return { run, jobs };
      }),
    );
    raw.push(...batch);
  }
  await Bun.write(resolve(out, "raw.json"), JSON.stringify(raw, null, 2));
  const jobs: ReturnType<typeof summarizeJob>[] = [];
  const unmeasurable: { run: number; job?: number; reason: string }[] = [];
  for (const item of raw) {
    if (!item.jobs.length) unmeasurable.push({ run: item.run.id, reason: "No jobs created" });
    for (const job of item.jobs) {
      try {
        jobs.push(summarizeJob(job));
      } catch (error) {
        unmeasurable.push({ run: item.run.id, job: job.id, reason: String(error) });
      }
    }
  }
  const groups = Object.groupBy(jobs, (job) => job.name);
  const summary = Object.fromEntries(
    Object.entries(groups).map(([name, rows]) => [
      name,
      {
        count: rows!.length,
        stages: Object.fromEntries(
          (["waiting", "setup", "running", "overhead", "total"] as const).map((stage) => [
            stage,
            {
              p50: percentile(
                rows!.map((row) => row[stage]),
                0.5,
              ),
              p95: percentile(
                rows!.map((row) => row[stage]),
                0.95,
              ),
            },
          ]),
        ),
      },
    ]),
  );
  const report = {
    requestedRuns: 150,
    availableRuns: runs.length,
    unmeasurable,
    runnerSeconds: jobs.reduce((sum, job) => sum + job.runnerSeconds, 0),
    summary,
    feedback: raw.map((item) => ({
      run: item.run.id,
      conclusion: item.run.conclusion,
      seconds: feedbackSeconds(item.run.created_at, item.jobs),
    })),
    jobs,
  };
  await Bun.write(resolve(out, "summary.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, jobs: undefined }, null, 2));
}
