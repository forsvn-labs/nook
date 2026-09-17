import { test, expect } from "bun:test";
import { PLAN_LIMITS } from "../../shared/plans";

test("free plan has finite soft limits", () => {
  expect(PLAN_LIMITS.free.maxBoards).toBe(3);
  expect(PLAN_LIMITS.free.maxNotesPerBoard).toBe(50);
});

test("web limits are only the free plan", () => {
  expect(Object.keys(PLAN_LIMITS)).toEqual(["free"]);
});
