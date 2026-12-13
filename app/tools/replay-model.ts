import { $ } from "bun";
import { pins } from "../tear.pins.json";

if (!pins.length) throw new Error("Missing Tear browser regressions");
for (const { id, file, token } of pins) {
  console.log(`Replaying ${id}: ${token}`);
  const run = await $`bunx --no-install tear test ${file} --replay ${token} --json`
    .quiet()
    .nothrow();
  if (!run.stdout.length) throw new Error(`${id}: ${run.stderr.toString()}`);
  const result = run.json();
  if (
    run.exitCode ||
    result.status !== "pass" ||
    result.staleToken !== false ||
    !result.steps?.length
  )
    throw new Error(
      `${id}: ${result.failure?.kind?.message ?? result.failure?.origin?.operator ?? result.status}`,
    );
  console.log(`PASS ${id}: ${result.steps.length} steps`);
}
