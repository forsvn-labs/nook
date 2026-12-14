// Runs the GitHub review checks on this machine: `bun run ci` from app/.
// Chromium and WebKit run natively. Firefox runs in the Linux Playwright image.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

type Task = { name: string; covers: string[]; cwd: "app" | "root"; command: string[] };
type Result = { name: string; code: number; seconds: number };

const root = resolve(import.meta.dir, "../..");
const seed = String(Date.now() % 2 ** 31);
const firefox = [
  "mkdir -p /work && tar --exclude=node_modules --exclude=dist --exclude=test-results -C /src -cf - app scripts | tar -C /work -xf -",
  "cd /work/app && bun install --frozen-lockfile >/dev/null && bun run build >/dev/null",
  "CI=1 bunx playwright test --project=firefox",
].join(" && ");

export const phases: Task[][] = [
  [
    { name: "lint", covers: ["lint"], cwd: "app", command: ["bun", "run", "lint"] },
    {
      name: "typecheck",
      covers: ["typecheck"],
      cwd: "app",
      command: ["sh", "-c", "bun run typecheck && bun check -p ../scripts/tsconfig.json"],
    },
    { name: "build", covers: ["build"], cwd: "app", command: ["bun", "run", "build"] },
    {
      name: "unit",
      covers: ["unit"],
      cwd: "app",
      command: [
        "sh",
        "-c",
        `bun test src/__tests__ fixtures/startup-build.test.ts --randomize --seed ${seed} && cd .. && bun test scripts/ci --randomize --seed ${seed}`,
      ],
    },
    {
      name: "migration",
      covers: ["migration"],
      cwd: "app",
      command: ["bun", "test", "fixtures/convex.test.ts", "--randomize", "--seed", seed],
    },
  ],
  [
    {
      name: "browsers",
      covers: [
        "browser-desktop",
        "browser-desktop-2",
        "browser-mobile",
        "browser-mobile-2",
        "browser-themes",
        "browser-themes-2",
        "browser-themes-3",
        "browser-themes-4",
        "browser-webkit",
      ],
      cwd: "app",
      command: [
        "bun",
        "run",
        "test:e2e",
        "--",
        "--project=desktop",
        "--project=mobile",
        "--project=webkit",
      ],
    },
  ],
  [
    { name: "model", covers: ["browser-model"], cwd: "app", command: ["bun", "run", "test:model"] },
    {
      name: "model-pins",
      covers: ["browser-model-pins"],
      cwd: "app",
      command: ["bun", "tools/replay-model.ts"],
    },
    {
      name: "transport",
      covers: ["transport"],
      cwd: "app",
      command: ["bun", "tools/run-local-backend.ts"],
    },
  ],
  // Linux Firefox paints in software inside Docker; it shares no CPU with other checks.
  [
    {
      name: "firefox",
      covers: ["browser-firefox"],
      cwd: "root",
      command: [
        "sh",
        "-c",
        `docker build -q -t nook-ci-firefox -f scripts/ci/firefox.Dockerfile scripts/ci >/dev/null && docker run --rm --ipc=host -v "${root}:/src:ro" -v nook-ci-bun-cache:/root/.bun/install/cache nook-ci-firefox bash -c '${firefox}'`,
      ],
    },
  ],
];

export const covered = phases.flat().flatMap((task) => task.covers);

export function summarize(results: Result[]) {
  const rows = results.map(
    (r) =>
      `| ${r.name} | ${r.code === 0 ? "passed" : `failed (exit ${r.code})`} | ${r.seconds.toFixed(1)} s |`,
  );
  return {
    ok: results.every((r) => r.code === 0),
    table: ["| Task | Result | Time |", "| --- | --- | ---: |", ...rows].join("\n"),
  };
}

function run(task: Task, logs: string): Promise<Result & { log: string }> {
  const log = join(logs, `${task.name}.log`);
  const out = createWriteStream(log);
  const started = performance.now();
  return new Promise((done) => {
    const child = spawn(task.command[0]!, task.command.slice(1), {
      cwd: task.cwd === "app" ? join(root, "app") : root,
      env: {
        ...process.env,
        // Match GitHub: headless Chromium shell and CI-only test behavior.
        CI: "1",
        NOOK_PREVIEW_PORT: "4410",
        NOOK_TEST_REPORT: join(logs, "browser-results.json"),
        NOOK_TEST_OUTPUT: join(logs, "browser-artifacts"),
      },
    });
    child.stdout.pipe(out);
    child.stderr.pipe(out);
    const finish = (code: number) => {
      out.end();
      done({ name: task.name, code, seconds: (performance.now() - started) / 1000, log });
    };
    child.on("error", () => finish(127));
    child.on("close", (code) => finish(code ?? 1));
  });
}

if (import.meta.main) {
  const logs = await mkdtemp(join(tmpdir(), "nook-local-ci-"));
  const started = performance.now();
  const results: (Result & { log: string })[] = [];
  for (const phase of phases) {
    const done = await Promise.all(phase.map((task) => run(task, logs)));
    results.push(...done);
    for (const r of done)
      console.log(`${r.code === 0 ? "✓" : "✘"} ${r.name} ${r.seconds.toFixed(1)} s`);
    // Browsers need a passing build; stop early instead of reporting noise.
    if (done.some((r) => r.name === "build" && r.code !== 0)) break;
  }
  const { ok, table } = summarize(results);
  const commit = Bun.spawnSync(["git", "rev-parse", "--short", "HEAD"], { cwd: root })
    .stdout.toString()
    .trim();
  console.log(
    `\nLocal CI on ${commit}, ${((performance.now() - started) / 1000).toFixed(0)} s, seed ${seed}\n\n${table}`,
  );
  for (const r of results.filter((r) => r.code !== 0)) {
    const text = await readFile(r.log, "utf8");
    console.log(
      `\n--- ${r.name} (last 40 lines of ${r.log})\n${text.split("\n").slice(-40).join("\n")}`,
    );
  }
  console.log(`\nLogs: ${logs}`);
  process.exit(ok ? 0 : 1);
}
