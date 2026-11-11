import { afterEach, beforeEach, expect, test } from "bun:test";
import { clearGuestNotes, GUEST_BOARD_ID, readGuestNotes, useGuestStore } from "../lib/guest-store";
import { useGroupStore, readGroups } from "../lib/group-store";
import { useCanvasStore } from "../lib/canvas-store";

if (typeof window === "undefined") {
  Object.defineProperty(globalThis, "window", { configurable: true, value: new EventTarget() });
}

if (typeof localStorage === "undefined") {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    get length(){return values.size;}, key:(i:number)=>[...values.keys()][i]??null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear(),
  } });
}

if (typeof requestAnimationFrame === "undefined") {
  Object.defineProperty(globalThis, "requestAnimationFrame", { configurable: true, value: (callback: FrameRequestCallback) => setTimeout(() => callback(performance.now()), 0) });
  Object.defineProperty(globalThis, "cancelAnimationFrame", { configurable: true, value: clearTimeout });
}

const note = { boardId: GUEST_BOARD_ID, title: "Keep this draft", color: "yellow", x: 0, y: 0, width: 240, height: 240, zIndex: 1 };
const space = { title: "Research", x: 10, y: 20, width: 520, height: 360, noteIds: [] };

beforeEach(async () => {
  localStorage.clear();
  await clearGuestNotes();
  useGroupStore.getState().loadForBoard(null);
  useCanvasStore.getState().loadForBoard(null);
});
afterEach(async () => {
  window.dispatchEvent(new Event("pagehide"));
  await new Promise(resolve => setTimeout(resolve, 350));
  await clearGuestNotes();
  useGroupStore.getState().loadForBoard(null);
  useCanvasStore.getState().loadForBoard(null);
});

test("pagehide flushes a just-created guest card before the debounce expires", async () => {
  const id = await useGuestStore.getState().actions.createNote(note);
  window.dispatchEvent(new Event("pagehide"));
  expect((await readGuestNotes())[0]?._id).toBe(id);
});

test("switching boards preserves a space created immediately before navigation", () => {
  useGroupStore.getState().loadForBoard("board-a");
  const id = useGroupStore.getState().createGroup(space);
  useGroupStore.getState().loadForBoard("board-b");
  expect(readGroups("board-a")[0]?.id).toBe(id);
  expect(readGroups("board-b")).toEqual([]);
});

test("switching boards preserves the latest live viewport", () => {
  useCanvasStore.getState().loadForBoard("board-a");
  useCanvasStore.getState().setCanvasLive({ panX: 81, panY: -17, zoom: 1.3 });
  useCanvasStore.getState().loadForBoard("board-b");
  useCanvasStore.getState().loadForBoard("board-a");
  expect(useCanvasStore.getState().panX).toBe(81);
  expect(useCanvasStore.getState().panY).toBe(-17);
  expect(useCanvasStore.getState().zoom).toBe(1.3);
});

test("pagehide saves spaces and viewport together without waiting for either timer", () => {
  useGroupStore.getState().loadForBoard("board-a");
  useCanvasStore.getState().loadForBoard("board-a");
  useGroupStore.getState().createGroup(space);
  useCanvasStore.getState().setCanvasLive({ panX: 42 });
  window.dispatchEvent(new Event("pagehide"));
  expect(readGroups("board-a")).toHaveLength(1);
  expect(JSON.parse(localStorage.getItem("nook_canvas_board-a") ?? "{}").panX).toBe(42);
});

test("clearing guest cards cancels a pending save so pagehide cannot resurrect them", async () => {
  await useGuestStore.getState().actions.createNote(note);
  await clearGuestNotes();
  window.dispatchEvent(new Event("pagehide"));
  expect(await readGuestNotes()).toEqual([]);
});

test("failed storage writes remain retryable after storage becomes available", async () => {
  const original = globalThis.localStorage;
  await useGuestStore.getState().actions.createNote(note);
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    get length(){return original.length;}, key: original.key.bind(original),
    getItem: original.getItem.bind(original), removeItem: original.removeItem.bind(original),
    setItem: () => { throw new DOMException("Full", "QuotaExceededError"); },
  } });
  try { window.dispatchEvent(new Event("pagehide")); }
  finally { Object.defineProperty(globalThis, "localStorage", { configurable: true, value: original }); }
  window.dispatchEvent(new Event("pagehide"));
  expect((await readGuestNotes())).toHaveLength(1);
});
