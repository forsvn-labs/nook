import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { taskLimits } from "./budget";
import { covered, phases, summarize } from "./local";

test("local CI runs every GitHub CI task", () => {
  for (const task of Object.keys(taskLimits)) expect(covered).toContain(task);
});

test("each local task runs once and browsers start after the build", () => {
  const names = phases.flat().map((task) => task.name);
  expect(new Set(names).size).toBe(names.length);
  const phaseOf = (name: string) => phases.findIndex((p) => p.some((t) => t.name === name));
  expect(phaseOf("browsers")).toBeGreaterThan(phaseOf("build"));
  expect(phaseOf("model")).toBeGreaterThan(phaseOf("build"));
  expect(phases[phaseOf("firefox")]!.map((t) => t.name)).toEqual(["firefox"]);
});

test("one failing task fails the run and is named in the summary", () => {
  const { ok, table } = summarize([
    { name: "lint", code: 0, seconds: 1.2 },
    { name: "unit", code: 1, seconds: 3.4 },
  ]);
  expect(ok).toBe(false);
  expect(table).toContain("| unit | failed (exit 1) | 3.4 s |");
  expect(summarize([{ name: "lint", code: 0, seconds: 1 }]).ok).toBe(true);
});

test("the Firefox image uses the app's Playwright version", () => {
  const pkg = JSON.parse(readFileSync(resolve(import.meta.dir, "../../app/package.json"), "utf8"));
  const docker = readFileSync(resolve(import.meta.dir, "firefox.Dockerfile"), "utf8");
  expect(docker).toContain(`playwright:v${pkg.devDependencies["@playwright/test"]}-noble`);
});
