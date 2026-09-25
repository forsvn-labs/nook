import { test, expect } from "bun:test";
import { normalizeEmail, clampFiniteStrict } from "../../convex/membershipHelpers";

test("normalizeEmail lowercases and trims", () => {
  expect(normalizeEmail("  User@Example.COM  ")).toBe("user@example.com");
});

test("clampFiniteStrict throws on non-finite input", () => {
  expect(() => clampFiniteStrict(NaN, 0, 10)).toThrow();
  expect(() => clampFiniteStrict(Infinity, 0, 10)).toThrow();
});
