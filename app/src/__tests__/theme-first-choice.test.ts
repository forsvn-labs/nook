import { afterEach, expect, test } from "bun:test";
import { askedKey, markAsked, readAsked, shouldAsk } from "../themes/preferences";

afterEach(() => {
  localStorage.removeItem(askedKey);
  markAsked(false);
});

test("a new browser without a saved theme is asked once", () => {
  expect(shouldAsk(readAsked(), undefined)).toBe(true);
  markAsked();
  expect(readAsked()).toBe(true);
  expect(shouldAsk(readAsked(), undefined)).toBe(false);
});

test("a board that already has a theme is not asked", () => {
  expect(shouldAsk(false, "night-pond")).toBe(false);
});

test("the answer survives a reload through browser storage", () => {
  markAsked();
  expect(localStorage.getItem(askedKey)).toBe("1");
});

test("blocked storage still asks only once in this tab", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const blocked = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: blocked, setItem: blocked, removeItem: blocked },
  });
  try {
    expect(readAsked()).toBe(false);
    markAsked();
    expect(readAsked()).toBe(true);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
  }
});
