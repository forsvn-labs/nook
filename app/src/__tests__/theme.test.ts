import { afterAll, beforeEach, expect, test } from "bun:test";

const store = new Map<string, string>();
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const memoryStorage: Storage = {
  get length() { return store.size; },
  key: (index: number) => [...store.keys()][index] ?? null,
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => {
    store.set(key, value);
  },
  removeItem: (key: string) => {
    store.delete(key);
  },
  clear: () => {
    store.clear();
  },
};

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: memoryStorage,
});

afterAll(() => {
  if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
  else Reflect.deleteProperty(globalThis, "localStorage");
});

import { readInitialTheme } from "../lib/theme";

beforeEach(() => {
  store.clear();
});

test("a first visit is light even when the OS asks for dark", () => {
  Object.defineProperty(globalThis, "matchMedia", {
    configurable: true,
    writable: true,
    value: () => ({ matches: true, media: "(prefers-color-scheme: dark)" }),
  });
  expect(readInitialTheme()).toBe("light");
});

test("a saved dark theme is still honored", () => {
  localStorage.setItem("theme", "dark");
  expect(readInitialTheme()).toBe("dark");
});

test("a saved light theme is still honored", () => {
  localStorage.setItem("theme", "light");
  expect(readInitialTheme()).toBe("light");
});

test("retired nature theme becomes light", () => {
  localStorage.setItem("theme", "nature");
  expect(readInitialTheme()).toBe("light");
});
