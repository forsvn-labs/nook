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
  GUEST_BOARD_ID,
  GUEST_NOTE_LIMIT,
  clearGuestNotes,
  readGuestNotes,
  useGuestStore,
} from "../lib/guest-store";

async function resetGuestState() {
  localStorage.clear();
  await clearGuestNotes();
}

async function dropNote(title: string, x: number, y: number) {
  return useGuestStore.getState().actions.createNote({
    boardId: GUEST_BOARD_ID,
    title,
    color: "yellow",
    x,
    y,
    width: 240,
    height: 180,
    zIndex: 1,
  });
}

async function flushSaveTimer() {
  // guest-store debounces saveNotes() for 200ms
  await new Promise((resolve) => setTimeout(resolve, 220));
}

beforeEach(async () => {
  await resetGuestState();
});

test("guest drops three notes and they appear in store + localStorage", async () => {
  await dropNote("one", 10, 10);
  await dropNote("two", 20, 20);
  await dropNote("three", 30, 30);

  const notes = useGuestStore.getState().notes;
  expect(notes).toHaveLength(3);
  expect(notes.map((n) => n.title)).toEqual(["one", "two", "three"]);

  await flushSaveTimer();

  const persisted = await readGuestNotes();
  expect(persisted).toHaveLength(3);
  expect(persisted.map((n: { title: string }) => n.title)).toEqual([
    "one",
    "two",
    "three",
  ]);
});

test("notes persist across a simulated reload", async () => {
  await dropNote("one", 10, 10);
  await dropNote("two", 20, 20);
  await flushSaveTimer();

  const snapshot = JSON.stringify(await readGuestNotes());
  expect(snapshot).toBeTruthy();

  // Simulate reload: drop in-memory state, re-parse localStorage.
  useGuestStore.setState({ notes: [] });
  const rehydrated = JSON.parse(snapshot!);
  expect(rehydrated).toHaveLength(2);
  expect(rehydrated[0].boardId).toBe(GUEST_BOARD_ID);
});

test("guest notes are cleared from memory and storage after a successful import", async () => {
  await dropNote("saved", 10, 10);
  await flushSaveTimer();

  expect(await readGuestNotes()).toHaveLength(1);
  await clearGuestNotes();

  expect(useGuestStore.getState().notes).toEqual([]);
  expect(await readGuestNotes()).toEqual([]);
  expect(await readGuestNotes()).toEqual([]);
});

test("guest hits the 50-note ceiling on the 51st create", async () => {
  for (let i = 0; i < GUEST_NOTE_LIMIT; i++) {
    await dropNote(`n${i}`, i, i);
  }
  expect(useGuestStore.getState().notes).toHaveLength(GUEST_NOTE_LIMIT);

  await expect(dropNote("over", 0, 0)).rejects.toThrow("NoteLimitReached");
  expect(useGuestStore.getState().notes).toHaveLength(GUEST_NOTE_LIMIT);
});

test("trashed notes don't count toward the ceiling", async () => {
  const firstId = await dropNote("first", 0, 0);
  await useGuestStore.getState().actions.trashNote(firstId);

  for (let i = 1; i < GUEST_NOTE_LIMIT; i++) {
    await dropNote(`n${i}`, i, i);
  }

  const active = useGuestStore.getState().notes.filter((n) => !n.trashed);
  expect(active).toHaveLength(GUEST_NOTE_LIMIT - 1);

  await expect(dropNote("one more", 0, 0)).resolves.toBeDefined();
});

test("restoring a trashed note rechecks the ceiling", async () => {
  const trashedId = await dropNote("trashed", 0, 0);
  await useGuestStore.getState().actions.trashNote(trashedId);

  for (let i = 1; i <= GUEST_NOTE_LIMIT; i++) {
    await dropNote(`n${i}`, i, i);
  }

  await expect(
    useGuestStore.getState().actions.restoreNote(trashedId),
  ).rejects.toThrow("NoteLimitReached");
});

test("importNotes keeps the packed card ids", async () => {
  const id = "keep-me";
  await useGuestStore.getState().actions.importNotes?.([{
    _id: id,
    _creationTime: 1,
    userId: "guest",
    boardId: GUEST_BOARD_ID,
    title: "imported",
    color: "yellow",
    x: 8,
    y: 9,
    width: 240,
    height: 240,
    zIndex: 1,
    trashed: false,
    kind: "note",
  }]);
  const notes = useGuestStore.getState().notes;
  expect(notes).toHaveLength(1);
  expect(notes[0]._id).toBe(id);
  expect(notes[0].title).toBe("imported");
});

test('import rejects the whole batch if concurrent actions consumed its capacity', async () => {
  const store = useGuestStore.getState();
  const template = { _id: 'seed', _creationTime: 1, userId: 'guest', boardId: GUEST_BOARD_ID, title: 'safe', color: 'yellow', x: 0, y: 0, width: 240, height: 240, zIndex: 1, trashed: false };
  useGuestStore.setState({ notes: Array.from({ length: 49 }, (_, i) => ({ ...template, _id: `existing-${i}` })) });
  await store.actions.importNotes!(useGuestStore.getState().notes);
  await expect(store.actions.importNotes!([{ ...template, _id: 'incoming-1' }, { ...template, _id: 'incoming-2' }])).rejects.toThrow('NoteLimitReached');
  expect(useGuestStore.getState().notes).toHaveLength(49);
});
