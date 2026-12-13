import { $ } from "bun";
import { pins } from "../tear.pins.json";

if (!pins.length) throw new Error("Missing Tear browser regressions");
for (const { id, file, token } of pins) {
  console.log(`Replaying ${id}: ${token}`);
  const result = await $`bunx --no-install tear test ${file} --replay ${token} --json`.json();
  if (result.status !== "pass" || result.staleToken !== false || !result.steps?.length)
    throw new Error(`${id}: ${JSON.stringify(result.failure ?? result.status)}`);
  console.log(`PASS ${id}: ${result.steps.length} steps`);
}
