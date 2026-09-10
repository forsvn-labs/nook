import { test, expect, beforeEach } from "bun:test";

// Polyfill localStorage for test environment
if (typeof globalThis.localStorage === "undefined") {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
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

import { useUIStore } from "../lib/store";
import { useCanvasStore } from "../lib/canvas-store";
import { DEFAULT_CANVAS } from "../lib/constants";

beforeEach(() => {
  // Reset stores to defaults
  useUIStore.setState({
    currentBoardId: null,
    selectedNoteIds: new Set(),
  });
  useCanvasStore.setState({ ...DEFAULT_CANVAS });
});

// setCurrentBoard
test("setCurrentBoard sets the board ID", () => {
  useUIStore.getState().setCurrentBoard("board-1");
  expect(useUIStore.getState().currentBoardId).toBe("board-1");
});

test("setCurrentBoard clears selection", () => {
  useUIStore.getState().setSelectedNoteIds(new Set(["note-1", "note-2"]));
  useUIStore.getState().setCurrentBoard("board-2");
  expect(useUIStore.getState().selectedNoteIds.size).toBe(0);
});

test("setCurrentBoard resets canvas for null board", () => {
  useCanvasStore.getState().setCanvas({ panX: 100, panY: 200, zoom: 1.5 });
  useUIStore.getState().setCurrentBoard(null);
  const { panX, panY, zoom } = useCanvasStore.getState();
  expect({ panX, panY, zoom }).toEqual(DEFAULT_CANVAS);
});

// toggleNoteSelection
test("toggleNoteSelection adds note to selection", () => {
  useUIStore.getState().toggleNoteSelection("note-1");
  expect(useUIStore.getState().selectedNoteIds.has("note-1")).toBe(true);
});

test("toggleNoteSelection removes note from selection", () => {
  useUIStore.getState().setSelectedNoteIds(new Set(["note-1"]));
  useUIStore.getState().toggleNoteSelection("note-1");
  expect(useUIStore.getState().selectedNoteIds.has("note-1")).toBe(false);
});

// clearSelection
test("clearSelection empties the set", () => {
  useUIStore.getState().setSelectedNoteIds(new Set(["a", "b", "c"]));
  useUIStore.getState().clearSelection();
  expect(useUIStore.getState().selectedNoteIds.size).toBe(0);
});

// selectAllNotes
test("selectAllNotes sets all provided IDs", () => {
  useUIStore.getState().selectAllNotes(["x", "y", "z"]);
  const sel = useUIStore.getState().selectedNoteIds;
  expect(sel.size).toBe(3);
  expect(sel.has("x")).toBe(true);
  expect(sel.has("y")).toBe(true);
  expect(sel.has("z")).toBe(true);
});

// setCanvas
test("setCanvas merges partial canvas state", () => {
  useCanvasStore.getState().setCanvas({ zoom: 1.5 });
  const { zoom, panX, panY } = useCanvasStore.getState();
  expect(zoom).toBe(1.5);
  expect(panX).toBe(DEFAULT_CANVAS.panX);
  expect(panY).toBe(DEFAULT_CANVAS.panY);
});

test("setCanvas rejects non-finite coordinates and clamps zoom", () => {
  useCanvasStore.getState().setCanvas({ panX: Number.NaN, zoom: 99 });
  const { panX, zoom } = useCanvasStore.getState();
  expect(panX).toBe(DEFAULT_CANVAS.panX);
  expect(zoom).toBe(2);
});
