import { afterEach, expect, test } from "bun:test";
import { askedKey, markAsked, readAsked, shouldAsk, subscribeChoice } from "../themes/preferences";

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

test("subscribeChoice ignores unrelated storage keys and fires on theme keys or clear", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const target = new EventTarget();
  Object.defineProperty(globalThis, "window", { configurable: true, value: target });
  let calls = 0;
  const unsubscribe = subscribeChoice(() => {
    calls += 1;
  });
  try {
    const dispatch = (key: string | null) => {
      const event = new Event("storage");
      Object.defineProperty(event, "key", { value: key });
      target.dispatchEvent(event);
    };
    dispatch("nook_guest_edit_tab_1");
    dispatch("nook_canvas_guest-board");
    expect(calls).toBe(0);
    dispatch("nook.theme.guest-board");
    expect(calls).toBe(1);
    dispatch(null);
    expect(calls).toBe(2);
  } finally {
    unsubscribe();
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
