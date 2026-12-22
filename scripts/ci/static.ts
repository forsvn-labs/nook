// Lint, types, build and non-browser tests in one job. They run at the same time,
// and the job lists every failure. Usage from app/: bun ../scripts/ci/static.ts
import { runWithinBudget } from "./budget";

export type Check = { name: string; limit: number; command: string[] };

export function staticChecks(seed: string): Check[] {
  const random = ["--randomize", "--seed", seed];
  return [
    { name: "lint", limit: 10, command: ["bun", "run", "lint"] },
    { name: "typecheck", limit: 10, command: ["bun", "run", "typecheck"] },
    {
      name: "typecheck scripts",
      limit: 10,
      command: ["bun", "check", "-p", "../scripts/tsconfig.json"],
    },
    { name: "build", limit: 30, command: ["bun", "run", "build"] },
    {
      name: "unit",
      limit: 30,
      command: ["bun", "test", "src/__tests__", "fixtures/startup-build.test.ts", ...random],
    },
    {
      name: "ci scripts",
      limit: 30,
      command: ["sh", "-c", `cd .. && bun test scripts/ci ${random.join(" ")}`],
    },
    {
      name: "migration",
      limit: 30,
      command: ["bun", "test", "fixtures/convex.test.ts", ...random],
    },
  ];
}

export async function runAll(list: Check[]) {
  const codes = await Promise.all(
    list.map(({ limit, command }) => runWithinBudget(limit, command)),
  );
  return list.filter((_, index) => codes[index] !== 0).map((check) => check.name);
}

if (import.meta.main) {
  const checks = staticChecks(process.env.NOOK_TEST_SEED ?? "1");
  const failed = await runAll(checks);
  console.log(failed.length ? `Failed: ${failed.join(", ")}` : `All ${checks.length} passed`);
  process.exit(failed.length ? 1 : 0);
}
