// Splits browser tests across CI jobs by recorded time, and proves that each job
// ran every test it was given.
//   bun ../scripts/ci/shards.ts run chromium 2     (from app/)
//   bun scripts/ci/shards.ts record                (from the repo; needs gh)
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

type Result = { duration: number; status: string };
type Spec = { title: string; tests: { projectName: string; results?: Result[] }[] };
type Suite = { title: string; specs?: Spec[]; suites?: Suite[] };
export type Report = { suites: Suite[] };
type Shard = { load: number; tests: string[] };
export type Times = Record<string, number>;

const timesFile = resolve(import.meta.dir, "test-times.json");
/** Seconds for a test that main has not measured yet. */
const UNKNOWN = 4;

type Group = {
  projects: string[];
  shards: number;
  workers?: number;
  env?: Record<string, string>;
};
export const groups = {
  chromium: { projects: ["desktop", "mobile"], shards: 8 },
  // Runners have no GPU, so WebKit drew through a software GPU. With 4 tests at a time
  // one test took 24-35 s, and the test limit is 30 s. Drawing on the CPU with 2 tests
  // at a time takes 9 s for the slowest test.
  webkit: {
    projects: ["webkit"],
    shards: 2,
    workers: 2,
    env: { WEBKIT_SKIA_ENABLE_CPU_RENDERING: "1" },
  },
  firefox: { projects: ["firefox"], shards: 1 },
} satisfies Record<string, Group>;

/** Every test in a report, in the form that `playwright --test-list` reads. */
export function testsIn(report: Report): Map<string, Result[]> {
  const found = new Map<string, Result[]>();
  const walk = (suite: Suite, path: string[]) => {
    const here = [...path, suite.title];
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests)
        found.set([`[${test.projectName}]`, ...here, spec.title].join(" › "), test.results ?? []);
    for (const child of suite.suites ?? []) walk(child, here);
  };
  for (const suite of report.suites) walk(suite, []);
  return found;
}

/** Gives the longest remaining test to the shard with the least work. */
export function plan(tests: string[], times: Times, count: number): string[][] {
  if (!Number.isInteger(count) || count < 1) throw new Error("Invalid shard count");
  const cost = (test: string) => times[test] ?? UNKNOWN;
  const shards = Array.from({ length: count }, (): Shard => ({ load: 0, tests: [] }));
  const ordered = tests.toSorted((a, b) => cost(b) - cost(a) || (a < b ? -1 : a > b ? 1 : 0));
  for (const test of ordered) {
    const shard = shards.reduce((least, next) => (next.load < least.load ? next : least));
    shard.tests.push(test);
    shard.load += cost(test);
  }
  return shards.map((shard) => shard.tests);
}

/** Planned tests that the report does not show as run, or as skipped by the test itself. */
export function missing(planned: string[], report: Report): string[] {
  const ran = testsIn(report);
  return planned.filter((test) => !ran.get(test)?.length);
}

export function timesFrom(reports: Report[]): Times {
  const entries = reports
    .flatMap((report) => [...testsIn(report)])
    .filter(([, results]) => results.length)
    .map(([test, results]): [string, number] => [
      test,
      Math.round(results.reduce((sum, result) => sum + result.duration, 0) / 100) / 10,
    ]);
  return Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

async function run(name: string, index: number) {
  const group: Group | undefined = Object.entries(groups).find(([key]) => key === name)?.[1];
  if (!group || !Number.isInteger(index) || index < 1 || index > group.shards)
    throw new Error(`Unknown shard: ${name} ${index}`);
  const projects = group.projects.map((project) => `--project=${project}`);
  const workers = group.workers ? [`--workers=${group.workers}`] : [];
  const list = Bun.spawn(["bunx", "playwright", "test", "--list", "--reporter=json", ...projects], {
    stdout: "pipe",
    stderr: "inherit",
  });
  const listed: Report & { errors?: unknown[] } = await new Response(list.stdout).json();
  if ((await list.exited) !== 0) throw new Error("Playwright could not list the tests");
  const all = [...testsIn(listed).keys()];
  if (!all.length) throw new Error(`No tests for ${name}`);
  const mine = plan(all, await Bun.file(timesFile).json(), group.shards)[index - 1]!;
  console.log(`${name} ${index}/${group.shards}: ${mine.length} of ${all.length} tests`);
  const dir = await mkdtemp(join(tmpdir(), "nook-shard-"));
  try {
    const file = join(dir, "tests.txt");
    const report = process.env.NOOK_TEST_REPORT ?? join(dir, "results.json");
    await Bun.write(file, mine.join("\n"));
    const code = await Bun.spawn(
      ["bunx", "playwright", "test", `--test-list=${file}`, ...projects, ...workers],
      {
        stdio: ["ignore", "inherit", "inherit"],
        env: { ...process.env, ...group.env, NOOK_TEST_REPORT: report },
      },
    ).exited;
    const lost = missing(mine, await Bun.file(report).json());
    if (lost.length) console.error(`These tests did not run:\n${lost.join("\n")}`);
    return code || (lost.length ? 1 : 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Refreshes test-times.json from the last green run on main. */
async function record() {
  const gh = async (...args: string[]) => {
    const child = Bun.spawn(["gh", ...args], { stdout: "pipe", stderr: "inherit" });
    const text = await new Response(child.stdout).text();
    if ((await child.exited) !== 0) throw new Error(`gh ${args[0]} failed`);
    return text.trim();
  };
  const id = await gh(
    "run",
    "list",
    "--branch=main",
    "--status=success",
    "--workflow=review-checks.yml",
    "--limit=1",
    "--json=databaseId",
    "--jq=.[0].databaseId",
  );
  const dir = await mkdtemp(join(tmpdir(), "nook-times-"));
  try {
    await gh("run", "download", id, "--dir", dir);
    const paths = (await readdir(dir, { recursive: true })).filter((p) =>
      p.endsWith("results.json"),
    );
    const reports = await Promise.all(
      paths.map(async (path): Promise<Report> => Bun.file(join(dir, path)).json()),
    );
    const times = timesFrom(reports);
    await Bun.write(timesFile, `${JSON.stringify(times, null, 2)}\n`);
    console.log(`Recorded ${Object.keys(times).length} tests from run ${id}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const [mode, name = "", shard = ""] = Bun.argv.slice(2);
  if (mode === "run") process.exit(await run(name, Number(shard)));
  else if (mode === "record") await record();
  else throw new Error("Use: shards.ts run <group> <number>, or shards.ts record");
}
