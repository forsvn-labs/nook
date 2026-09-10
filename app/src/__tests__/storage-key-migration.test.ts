import { expect, test } from "bun:test";
import { migrateStorageKeys } from "../lib/storage-key-migration";

class MemoryStorage {
  private values = new Map<string, string>();

  constructor(private readonly failOnSetKey?: string) {}

  get length() {
    return this.values.size;
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.values.delete(key);
  }

  setItem(key: string, value: string) {
    if (key === this.failOnSetKey) throw new Error("storage unavailable");
    this.values.set(key, value);
  }
}

test("legacy guest notes migrate from Rumpere to Nook in one load", () => {
  const storage = new MemoryStorage();
  const notes = JSON.stringify([{ _id: "legacy-note", title: "kept" }]);
  storage.setItem("rumpere_guest_notes", notes);

  migrateStorageKeys(storage);

  expect(storage.getItem("nook_guest_notes")).toBe(notes);
  expect(storage.getItem("rumpere_guest_notes")).toBeNull();
  expect(storage.getItem("conquis_guest_notes")).toBeNull();
  expect(storage.getItem("conquis_keys_migrated")).toBe("1");
  expect(storage.getItem("nook_keys_migrated")).toBe("1");
});

test("existing destination values win without deleting legacy data", () => {
  const storage = new MemoryStorage();
  storage.setItem("rumpere_guest_notes", "legacy");
  storage.setItem("conquis_guest_notes", "current");

  migrateStorageKeys(storage);

  expect(storage.getItem("conquis_guest_notes")).toBeNull();
  expect(storage.getItem("nook_guest_notes")).toBe("current");
  expect(storage.getItem("rumpere_guest_notes")).toBe("legacy");
});

test("multiple legacy canvas keys migrate once", () => {
  const storage = new MemoryStorage();
  storage.setItem("rumpere_canvas_alpha", "alpha");
  storage.setItem("rumpere_canvas_beta", "beta");

  migrateStorageKeys(storage);

  expect(storage.getItem("nook_canvas_alpha")).toBe("alpha");
  expect(storage.getItem("nook_canvas_beta")).toBe("beta");
  expect(storage.getItem("rumpere_canvas_alpha")).toBeNull();
  expect(storage.getItem("rumpere_canvas_beta")).toBeNull();

  storage.setItem("rumpere_canvas_late", "late");
  migrateStorageKeys(storage);
  expect(storage.getItem("rumpere_canvas_late")).toBe("late");
  expect(storage.getItem("nook_canvas_late")).toBeNull();
});

test("a failed write preserves the source and leaves migration retryable", () => {
  const storage = new MemoryStorage("conquis_guest_notes");
  storage.setItem("rumpere_guest_notes", "legacy");

  migrateStorageKeys(storage);

  expect(storage.getItem("rumpere_guest_notes")).toBe("legacy");
  expect(storage.getItem("conquis_guest_notes")).toBeNull();
  expect(storage.getItem("conquis_keys_migrated")).toBeNull();
  expect(storage.getItem("nook_keys_migrated")).toBeNull();
});
