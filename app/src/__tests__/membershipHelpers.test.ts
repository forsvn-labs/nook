import { test, expect } from "bun:test";
import { normalizeEmail, clampFiniteStrict, clampFiniteSafe } from "../../convex/membershipHelpers";

test("normalizeEmail lowercases and trims", () => {
  expect(normalizeEmail("  User@Example.COM  ")).toBe("user@example.com");
});

test("clampFiniteStrict throws on non-finite input", () => {
  expect(() => clampFiniteStrict(NaN, 0, 10)).toThrow();
  expect(() => clampFiniteStrict(Infinity, 0, 10)).toThrow();
});

test("clampFiniteStrict clamps within range", () => {
  expect(clampFiniteStrict(5, 0, 10)).toBe(5);
  expect(clampFiniteStrict(-5, 0, 10)).toBe(0);
  expect(clampFiniteStrict(15, 0, 10)).toBe(10);
});

test("clampFiniteSafe falls back to min on non-finite input", () => {
  expect(clampFiniteSafe(NaN, 0, 10)).toBe(0);
  expect(clampFiniteSafe(Infinity, 0, 10)).toBe(0);
});
