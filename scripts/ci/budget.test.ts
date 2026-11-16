import { expect, test } from "bun:test";
import { requireBelow, runWithinBudget } from "./budget";

test("a budget is strict and missing measurements fail closed", () => {
  expect(() => requireBelow(4.99, 5, "lint")).not.toThrow();
  expect(() => requireBelow(5, 5, "lint")).toThrow();
  expect(() => requireBelow(NaN, 5, "lint")).toThrow();
  expect(() => requireBelow(-1, 5, "lint")).toThrow();
});

test("a fast failing command never becomes a passing timing result", async () => {
  expect(await runWithinBudget(3, [process.execPath, "-e", "process.exit(42)"])).toBe(42);
});

test("a hung command is killed and fails without a retry", async () => {
  expect(await runWithinBudget(0.1, [process.execPath, "-e", "setInterval(() => {}, 1000)"])).toBe(
    124,
  );
});
