import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { taskLimits } from "./budget";
import { groups, missing, plan, testsIn, timesFrom, type Report } from "./shards";

const report = (results: { duration: number; status: string }[]): Report => ({
  suites: [
    {
      title: "a.e2e.ts",
      specs: [{ title: "one", tests: [{ projectName: "desktop", results }] }],
      suites: [
        { title: "group", specs: [{ title: "two", tests: [{ projectName: "mobile", results }] }] },
      ],
    },
  ],
});

test("the shards together hold every test exactly once, for any times", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const random = (n: number) => ((seed * 9301 + n * 49297) % 233280) / 233280;
    const tests = Array.from({ length: seed % 37 }, (_, i) => `test ${i}`);
    const times = Object.fromEntries(
      tests.filter((_, i) => random(i) > 0.3).map((name, i) => [name, random(i) * 20]),
    );
    const count = 1 + (seed % 8);
    const shards = plan(tests, times, count);
    expect(shards).toHaveLength(count);
    expect(shards.flat().toSorted()).toEqual(tests.toSorted());
    // Each job computes the plan alone, so the listing order must not change it.
    expect(plan(tests.toReversed(), times, count)).toEqual(shards);
  }
});

test("long tests spread out instead of landing in one job", () => {
  const times = { a: 18, b: 17, c: 3, d: 3, e: 3 };
  const loads = plan(Object.keys(times), times, 2).map((shard) =>
    shard.reduce((sum, name) => sum + Number(new Map(Object.entries(times)).get(name)), 0),
  );
  expect(Math.max(...loads)).toBeLessThanOrEqual(24);
});

test("names match the format of a Playwright test list", () => {
  expect([...testsIn(report([])).keys()]).toEqual([
    "[desktop] › a.e2e.ts › one",
    "[mobile] › a.e2e.ts › group › two",
  ]);
});

test("a planned test that did not run is an error, also when its shard passed", () => {
  const planned = ["[desktop] › a.e2e.ts › one", "[desktop] › a.e2e.ts › renamed"];
  expect(missing(planned, report([{ duration: 5, status: "passed" }]))).toEqual([planned[1]!]);
  expect(missing(planned.slice(0, 1), report([]))).toEqual([planned[0]!]);
  expect(missing(planned.slice(0, 1), report([{ duration: 0, status: "skipped" }]))).toEqual([]);
});

test("times are seconds with one decimal", () => {
  expect(timesFrom([report([{ duration: 1234, status: "passed" }])])).toEqual({
    "[desktop] › a.e2e.ts › one": 1.2,
    "[mobile] › a.e2e.ts › group › two": 1.2,
  });
});

test("every shard and every Playwright project has a required job", () => {
  const jobs = Object.entries(groups).flatMap(([name, { shards }]) =>
    Array.from({ length: shards }, (_, i) => `browser-${name}-${i + 1}`),
  );
  const browser = Object.keys(taskLimits).filter((task) => /^browser-(?!model)/.test(task));
  expect(browser.toSorted()).toEqual(jobs.toSorted());
  const config = readFileSync(resolve(import.meta.dir, "../../app/playwright.config.ts"), "utf8");
  const block = config.slice(config.indexOf("projects:"), config.indexOf("webServer:"));
  const projects = [...block.matchAll(/name:\s*"([^"]+)"/g)].map((match) => match[1]!);
  expect(
    Object.values(groups)
      .flatMap((group) => group.projects)
      .toSorted(),
  ).toEqual(projects.toSorted());
});
