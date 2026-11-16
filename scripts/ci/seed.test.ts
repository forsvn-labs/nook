import { expect, test } from "bun:test";
import { seedFromRun } from "./seed";

test("large Actions run IDs fit Bun's unsigned 32-bit seed", () => {
  expect(seedFromRun("43808673906")).toBe(859000946);
});

test("zero and rollover are valid reproducible seeds", () => {
  expect(seedFromRun("0")).toBe(0);
  expect(seedFromRun("4294967296")).toBe(0);
  expect(seedFromRun("4294967295")).toBe(4294967295);
});

test("invalid run IDs do not silently disable random order", () => {
  expect(() => seedFromRun("")).toThrow();
  expect(() => seedFromRun("-1")).toThrow();
  expect(() => seedFromRun("not-a-run")).toThrow();
});
