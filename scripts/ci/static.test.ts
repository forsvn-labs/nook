import { expect, test } from "bun:test";
import { runAll, staticChecks } from "./static";

test("one failure does not hide another, and passes are not listed", async () => {
  const failed = await runAll([
    { name: "a", limit: 5, command: ["false"] },
    { name: "b", limit: 5, command: ["true"] },
    { name: "c", limit: 5, command: ["sh", "-c", "exit 3"] },
    { name: "slow", limit: 0.05, command: ["sleep", "2"] },
  ]);
  expect(failed).toEqual(["a", "c", "slow"]);
});

test("the static job keeps every check it replaced", () => {
  const commands = staticChecks("7")
    .map((check) => check.command.join(" "))
    .join("\n");
  for (const part of [
    "bun run lint",
    "bun run typecheck",
    "bun check -p ../scripts/tsconfig.json",
    "bun run build",
    "bun test src/__tests__ fixtures/startup-build.test.ts",
    "bun test scripts/ci --randomize --seed 7",
    "bun test fixtures/convex.test.ts",
  ])
    expect(commands).toContain(part);
});
