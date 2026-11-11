import { test, expect, beforeEach } from "bun:test";

if (typeof globalThis.localStorage === "undefined") {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      get length(){return store.size;}, key:(i:number)=>[...store.keys()][i]??null,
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
    },
  });
}

import {
  GUEST_STORAGE_KEY,
  GUEST_BOARD_ID,
  useGuestStore,
} from "../lib/guest-store";
import {
  applyGuestMigrationOutcome,
  buildGuestImportPayload,
  withUploadedGuestBlobs,
  type GuestMigrationOutcome,
} from "../lib/guest-migration";
import { putGuestBlob, clearGuestBlobs } from "../lib/guest-blobs";
import type { NoteData } from "../lib/note-context";

function seedGuestNotes(notes: Partial<NoteData>[]): NoteData[] {
  const full: NoteData[] = notes.map((n, i) => ({
    _id: `guest-${i}`,
    _creationTime: Date.now(),
    userId: "guest",
    boardId: GUEST_BOARD_ID,
    title: n.title ?? `note-${i}`,
    description: n.description,
    color: n.color ?? "yellow",
    x: n.x ?? i * 20,
    y: n.y ?? i * 20,
    width: n.width ?? 240,
    height: n.height ?? 180,
    zIndex: n.zIndex ?? 1,
    trashed: n.trashed ?? false,
    trashedAt: n.trashedAt,
    kind: n.kind,
    href: n.href,
    mime: n.mime,
    fileName: n.fileName,
    storageId: n.storageId,
    textPreview: n.textPreview,
  }));
  localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(full));
  return full;
}

beforeEach(() => {
  localStorage.clear();
  useGuestStore.setState({ notes: [] });
});

test("import payload names the board 'Welcome' and carries all active notes", () => {
  const seeded = seedGuestNotes([{ title: "one" }, { title: "two" }]);
  const payload = buildGuestImportPayload(seeded);

  expect(payload.boards).toHaveLength(1);
  expect(payload.boards[0].name).toBe("Welcome");
  expect(payload.boards[0].localId).toBe(GUEST_BOARD_ID);
  expect(payload.notes).toHaveLength(2);
  expect(payload.notes[0].localBoardId).toBe(GUEST_BOARD_ID);
  expect(payload.notes.map((n) => n.title)).toEqual(["one", "two"]);
});

test("trashed guest notes are filtered out of the migration payload", () => {
  const seeded = seedGuestNotes([
    { title: "kept" },
    { title: "deleted", trashed: true, trashedAt: Date.now() },
  ]);
  const payload = buildGuestImportPayload(seeded);

  expect(payload.notes).toHaveLength(1);
  expect(payload.notes[0].title).toBe("kept");
});

test("empty guest state yields no migration prompt", () => {
  const payload = buildGuestImportPayload([]);
  expect(payload.notes).toHaveLength(0);
});

test("migration payload passes the Convex importLocalData argument shape", () => {
  const seeded = seedGuestNotes([
    { title: "first", x: 100, y: 200, color: "pink", description: "<p>hi</p>" },
  ]);
  const payload = buildGuestImportPayload(seeded);
  const note = payload.notes[0];

  expect(note.localBoardId).toBe(GUEST_BOARD_ID);
  expect(note.title).toBe("first");
  expect(note.color).toBe("pink");
  expect(Number.isFinite(note.x)).toBe(true);
  expect(Number.isFinite(note.y)).toBe(true);
  expect(Number.isFinite(note.width)).toBe(true);
  expect(Number.isFinite(note.height)).toBe(true);
  expect(Number.isFinite(note.zIndex)).toBe(true);
  expect(note.trashed).toBe(false);
  expect(note.description).toBe("<p>hi</p>");
});

test("migration payload carries typed card fields", () => {
  const seeded = seedGuestNotes([
    { title: "https://example.com/photo.png", kind: "link", href: "https://example.com/photo.png" },
  ]);
  const payload = buildGuestImportPayload(seeded);
  expect(payload.notes[0].kind).toBe("link");
  expect(payload.notes[0].href).toBe("https://example.com/photo.png");
});

test("failed blob upload aborts guest migration instead of dropping the storage id", async () => {
  const seeded = seedGuestNotes([{ title: "shot", kind: "image" }]);
  await putGuestBlob(seeded[0]._id, new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }));
  await expect(
    withUploadedGuestBlobs(seeded, async () => {
      throw new Error("no upload url");
    }),
  ).rejects.toThrow("no upload url");
  await clearGuestBlobs();
});

const GUEST_MIGRATION_CASES: Array<[GuestMigrationOutcome, number]> = [
  ["imported", 1],
  ["not-imported", 0],
  ["failed", 0],
  ["skipped", 0],
];

test.each(GUEST_MIGRATION_CASES)(
  "guest-note outcome %s applies the data-clearing policy",
  (outcome, expectedClearCount) => {
    let clearCount = 0;
    applyGuestMigrationOutcome(
      outcome,
      () => { clearCount++; },
    );
    expect(clearCount).toBe(expectedClearCount);
  },
);
test('missing original media aborts migration and keeps browser cards', async () => {
  const seeded = seedGuestNotes([{title:'missing image',kind:'image'}]);
  await expect(withUploadedGuestBlobs(seeded,async()=> 'unused')).rejects.toThrow('Original media is missing');
  expect(localStorage.getItem(GUEST_STORAGE_KEY)).toBeTruthy();
});
