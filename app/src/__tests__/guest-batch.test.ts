import { expect, spyOn, test } from "bun:test";
import { resolveObjectURL } from "node:buffer";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { Storage } from "happy-dom";
import { placeCards } from "../lib/canvas-geometry";
import { journalGuestEdit, journalGuestEdits } from "../lib/guest-database";
import {
  GUEST_NOTE_LIMIT,
  tryDropGuestNotes,
  GUEST_STORAGE_KEY,
  readGuestNotes,
  refreshGuestNotes,
  useGuestStore,
} from "../lib/guest-store";
import { forgetPreviewUrl, peekPreviewUrl, rememberPreviewUrl } from "../lib/ingest/preview";
import type { NoteData } from "../lib/note-context";

function card(i: number): NoteData {
  return {
    _id: String(i),
    _creationTime: 1,
    boardId: "guest-board",
    userId: "guest",
    title: "saved",
    color: "yellow",
    trashed: false,
    x: i,
    y: 0,
    width: 240,
    height: 200,
    zIndex: i,
  };
}

async function withBoard(notes: NoteData[], run: () => Promise<void>) {
  const database = Object.getOwnPropertyDescriptor(globalThis, "indexedDB")!;
  const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage")!;
  const previous = useGuestStore.getState();
  try {
    Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: new IDBFactory() });
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: new Storage(),
    });
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(notes));
    useGuestStore.setState({ notes: [] });
    await run();
  } finally {
    useGuestStore.setState(previous, true);
    Object.defineProperty(globalThis, "localStorage", storage);
    Object.defineProperty(globalThis, "indexedDB", database);
  }
}

const { actions } = useGuestStore.getState();
const changes = [
  { id: "0", updates: { width: 360 } },
  { id: "1", updates: { color: "blue" } },
];

propTest(
  "guest reads initialize the board once and refresh without rewriting it",
  { seed: 20261226, maxRuns: 20 },
  property(gen.int({ min: 0, max: GUEST_NOTE_LIMIT }), async (count) => {
    const notes = Array.from({ length: count }, (_, i) => card(i));
    await withBoard(notes, async () => {
      const put = spyOn(IDBObjectStore.prototype, "put");
      try {
        expect(await readGuestNotes(), "legacy board").toEqual(notes);
        expect(put, "initialization").toHaveBeenCalledTimes(1);
        localStorage.setItem(GUEST_STORAGE_KEY, "{broken");
        const [snapshot] = await Promise.all([readGuestNotes(), refreshGuestNotes()]);
        expect(snapshot, "stored board").toEqual(notes);
        expect(useGuestStore.getState().notes, "refreshed board").toEqual(notes);
        expect(put, "no extra writes").toHaveBeenCalledTimes(1);
      } finally {
        put.mockRestore();
      }
    });
  })
    .example([0])
    .example([GUEST_NOTE_LIMIT]),
);

test("a guest mutation that returns the same array still persists in-place changes", async () => {
  const { transactGuestNotes } = await import("../lib/guest-database");
  await withBoard([card(0)], async () => {
    await readGuestNotes();
    await transactGuestNotes((notes) => {
      notes[0].title = "changed";
      return notes;
    });
    expect((await readGuestNotes())[0].title).toBe("changed");
  });
});

test("a refresh rejects a broken journal even after board initialization", async () => {
  await withBoard([card(0)], async () => {
    await readGuestNotes();
    const key = "nook_guest_batch_broken_1";
    localStorage.setItem(key, "{}");
    await expect(refreshGuestNotes()).rejects.toThrow("Cannot recover a guest edit");
    expect(localStorage.getItem(key)).toBe("{}");
    expect(useGuestStore.getState().notes).toEqual([]);
  });
});

propTest(
  "one guest write patches only selected fields on the latest board",
  { seed: 20261226, maxRuns: 50 },
  property(gen.int({ min: 2, max: GUEST_NOTE_LIMIT }), async (count) => {
    const notes = Array.from({ length: count + 1 }, (_, i) => card(i));
    await withBoard(notes, async () => {
      journalGuestEdit("0", { title: "newer" });
      const edits = notes.slice(0, count).map((n) => ({
        id: n._id,
        updates: { width: 300 + n.x, color: n.x % 2 ? "blue" : "pink" },
      }));
      const put = spyOn(IDBObjectStore.prototype, "put");
      try {
        await actions.bulkUpdateNotes(edits);
        expect(
          put.mock.calls.filter(([, key]) => key === "notes"),
          "one board write",
        ).toHaveLength(1);
      } finally {
        put.mockRestore();
      }
      notes[0].title = "newer";
      const expected = notes.map((n, i) => ({ ...n, ...edits[i]?.updates }));
      expect(useGuestStore.getState().notes, "published board").toEqual(expected);
      expect(await readGuestNotes(), "durable board").toEqual(expected);
    });
  }).example([2]),
);

propTest(
  "only committed guest trash releases previews, including late reads",
  { seed: 20261226, maxRuns: 32 },
  property(gen.int({ min: 1, max: 8 }), gen.bool(), async (count, otherTab) => {
    const notes = Array.from({ length: count + 1 }, (_, i) => card(i));
    const ids = notes.slice(1).map((n) => n._id);
    await withBoard(notes, async () => {
      await refreshGuestNotes();
      const original = new Blob(["original"]);
      const keep = rememberPreviewUrl("0", original);
      const staged = rememberPreviewUrl("staged", original);
      try {
        const urls = ids.map((id) => rememberPreviewUrl(id, original));
        expect(resolveObjectURL(urls[0])?.size, "live before trash").toBe(original.size);
        if (otherTab) {
          const { transactGuestNotes } = await import("../lib/guest-database");
          await transactGuestNotes((current) =>
            current.map((n) => (ids.includes(n._id) ? { ...n, trashed: true } : n)),
          );
          await refreshGuestNotes();
        } else if (ids.length === 1) await actions.trashNote(ids[0]);
        else await actions.bulkTrash(ids);
        for (const id of ids) expect(peekPreviewUrl(id), "trashed preview").toBeNull();
        for (const url of urls) expect(resolveObjectURL(url), "revoked URL").toBeUndefined();
        const late = rememberPreviewUrl(ids[0], original);
        expect(resolveObjectURL(late), "late URL revoked").toBeUndefined();
        expect(peekPreviewUrl(ids[0]), "read finished after trash").toBeNull();
        expect(peekPreviewUrl("staged"), "unpublished preview").toBe(staged);
        expect(peekPreviewUrl("0"), "unrelated preview").toBe(keep);
        expect(resolveObjectURL(keep)?.size, "unrelated URL still live").toBe(original.size);
        await actions.bulkRestore(ids);
        const rebuilt = rememberPreviewUrl(ids[0], original);
        expect(peekPreviewUrl(ids[0]), "restored preview").toBe(rebuilt);
      } finally {
        forgetPreviewUrl("staged");
        for (const n of notes) forgetPreviewUrl(n._id);
      }
    });
  })
    .example([1, false])
    .example([2, true]),
);

test("failed guest trash keeps its preview", async () => {
  await withBoard([card(0)], async () => {
    await refreshGuestNotes();
    const url = rememberPreviewUrl("0", new Blob(["original"]));
    const put = spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    try {
      await expect(actions.trashNote("0")).rejects.toThrow("Full");
      expect(peekPreviewUrl("0")).toBe(url);
    } finally {
      put.mockRestore();
      forgetPreviewUrl("0");
    }
  });
});

test("a full journal rejects the whole selection before opening IndexedDB", async () => {
  const notes = [card(0), card(1)];
  await withBoard(notes, async () => {
    const open = spyOn(indexedDB, "open");
    const original = localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        setItem() {
          throw new DOMException("Full", "QuotaExceededError");
        },
      },
    });
    try {
      await expect(actions.bulkUpdateNotes(changes)).rejects.toThrow("Full");
      expect(open).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(globalThis, "localStorage", { configurable: true, value: original });
      open.mockRestore();
    }
    expect(await readGuestNotes()).toEqual(notes);
  });
});

test("failed IndexedDB write leaves one recoverable selection and no acknowledgement", async () => {
  await withBoard([card(0), card(1)], async () => {
    const put = spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    try {
      await expect(actions.bulkUpdateNotes(changes)).rejects.toThrow("Full");
      expect(useGuestStore.getState().notes).toEqual([]);
      expect(localStorage.length).toBe(2); // Legacy board plus one journal entry.
    } finally {
      put.mockRestore();
    }
    expect(await readGuestNotes()).toEqual([
      { ...card(0), width: 360 },
      { ...card(1), color: "blue" },
    ]);
    expect(localStorage.length).toBe(1);
  });
});

test("restore checks room for the entire selection and commits once on retry", async () => {
  const notes = Array.from({ length: GUEST_NOTE_LIMIT + 1 }, (_, i) => card(i));
  notes[0].trashed = notes[1].trashed = true;
  await withBoard(notes, async () => {
    const ids = ["0", "1", "1", "missing"];
    await expect(actions.bulkRestore(ids)).rejects.toThrow("NoteLimitReached");
    expect(await readGuestNotes()).toEqual(notes);
    await actions.trashNote("2");
    const put = spyOn(IDBObjectStore.prototype, "put");
    try {
      await actions.bulkRestore(ids);
      expect(put.mock.calls.filter(([, key]) => key === "notes")).toHaveLength(1);
    } finally {
      put.mockRestore();
    }
    expect((await readGuestNotes()).filter((n) => n.trashed).map((n) => n._id)).toEqual(["2"]);
  });
});

test("a stale batch cannot undo a later edit after interrupted journal cleanup", async () => {
  await withBoard([card(0), card(1)], async () => {
    const save = actions.bulkUpdateNotes(changes);
    const key = Object.keys(localStorage).find((name) => name !== GUEST_STORAGE_KEY);
    const entry = localStorage.getItem(key);
    await save;
    await actions.updateNote("1", { color: "pink" });
    localStorage.setItem(key, entry);
    expect(await readGuestNotes()).toEqual([
      { ...card(0), width: 360 },
      { ...card(1), color: "pink" },
    ]);
  });
});

test("overlapping updates preserve fields from the batch and the editor", async () => {
  await withBoard([card(0), card(1)], async () => {
    await Promise.all([
      actions.bulkUpdateNotes(changes),
      actions.updateNote("0", { title: "edited", width: 320 }),
    ]);
    expect(await readGuestNotes()).toEqual([
      { ...card(0), title: "edited", width: 320 },
      { ...card(1), color: "blue" },
    ]);
  });
});

test("an older tab can consume single edits without skipping a pending batch", async () => {
  await withBoard([card(0), card(1)], async () => {
    const legacyKeys = () =>
      Object.keys(localStorage).filter((k) => k.startsWith("nook_guest_edit_"));
    journalGuestEdit("0", { title: "first" });
    const first = legacyKeys();
    expect(first).toHaveLength(1);
    journalGuestEdits(changes);
    journalGuestEdit("1", { color: "pink" });
    // Old tabs advance one watermark per writer. They must not see an edit
    // after a batch they cannot apply, or the whole batch would be skipped.
    expect(legacyKeys()).toEqual(first);
    expect(await readGuestNotes()).toEqual([
      { ...card(0), title: "first", width: 360 },
      { ...card(1), color: "pink" },
    ]);
    journalGuestEdit("1", { title: "next" });
    expect(legacyKeys()).toHaveLength(1);
    expect((await readGuestNotes())[1].title).toBe("next");
  });
});

propTest(
  "guest drops append the ordered prefix that fits on the durable board",
  { seed: 20261226, maxRuns: 50 },
  property(
    gen.int({ min: 0, max: GUEST_NOTE_LIMIT }),
    gen.int({ min: 2, max: 55 }),
    async (active, count) => {
      const notes = Array.from({ length: active + 1 }, (_, i) => card(i));
      notes[0].trashed = true;
      const drafts = Array.from({ length: count }, (_, i) => ({
        kind: "note" as const,
        title: "File " + i,
        description: "<p>Text</p>",
        mime: "text/plain",
        fileName: i + ".txt",
        fileSize: 4,
        width: 240,
        height: 240,
        color: "yellow",
      }));
      await withBoard(notes, async () => {
        const origin = { x: 120, y: 120 };
        const result = await tryDropGuestNotes(drafts, origin, (current) => current, 0);
        const saved = await readGuestNotes();
        const added = saved.slice(notes.length);
        const expected = drafts.slice(0, GUEST_NOTE_LIMIT - active);
        const positions = placeCards(expected, origin, notes.slice(1));
        expect(saved.slice(0, notes.length), "existing cards including trash").toEqual(notes);
        expect(added.length, "capacity").toBe(expected.length);
        expect(result.ids, "undo ids").toEqual(added.map((note) => note._id));
        expect(new Set(result.ids).size, "unique ids").toBe(expected.length);
        for (const [i, draft] of expected.entries()) {
          expect(added[i], "metadata and stacking order").toMatchObject({
            ...draft,
            ...positions[i],
            zIndex: active + i + 1,
          });
        }
      });
    },
  )
    .example([48, 3])
    .example([0, 50])
    .example([50, 2]),
);

test("a mixed drop stays on the file path without committing its notes first", async () => {
  await withBoard([], async () => {
    const note = {
      kind: "note" as const,
      title: "First",
      mime: "text/plain",
      fileName: "first.txt",
      fileSize: 5,
      width: 240,
      height: 240,
      color: "yellow",
    };
    const file = {
      ...note,
      kind: "data" as const,
      mime: "application/json",
      blob: new Blob(["{}"]),
    };
    expect(await tryDropGuestNotes([note, file], { x: 0, y: 0 }, () => [], 0)).toBeNull();
    expect(await readGuestNotes()).toEqual([]);
  });
});
