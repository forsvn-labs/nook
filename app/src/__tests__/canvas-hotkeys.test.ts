import { describe, expect, test } from "bun:test";
import { canvasCommand } from "../lib/canvas-hotkeys";
import { viewportBetween } from "../lib/canvas-camera";
import { copyArgs } from "../lib/card-copy";
import type { NoteData } from "../lib/note-context";

const press = (key: string, extra: Partial<Parameters<typeof canvasCommand>[0]> = {}) =>
  canvasCommand({
    key,
    code: /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...extra,
  });

describe("canvas hotkeys", () => {
  test("plain keys", () => {
    expect(press("n")).toBe("note");
    expect(press("N")).toBe("note"); // Caps Lock
    expect(press("Backspace")).toBe("delete");
    expect(press("Delete")).toBe("delete");
    expect(press("Escape")).toBe("escape");
    expect(press("?", { shiftKey: true, code: "Slash" })).toBe("help");
    expect(press("+", { shiftKey: true, code: "Equal" })).toBe("zoomIn");
    expect(press("!", { shiftKey: true, code: "Digit1" })).toBe("fit");
    expect(press("ArrowUp", { shiftKey: true })).toBe("arrow");
  });

  test("a browser shortcut never adds or deletes a card", () => {
    for (const mod of [{ metaKey: true }, { ctrlKey: true }]) {
      for (const key of ["n", "t", "f", "Backspace", "r", "w", "Enter"])
        expect(press(key, mod)).toBeNull();
    }
    expect(press("n", { altKey: true })).toBeNull();
    expect(press("c", { metaKey: true, shiftKey: true })).toBeNull();
  });

  test("editing keys work with Command and Ctrl", () => {
    for (const mod of [{ metaKey: true }, { ctrlKey: true }]) {
      expect(press("z", mod)).toBe("undo");
      expect(press("Z", { ...mod, shiftKey: true })).toBe("redo");
      expect(press("d", mod)).toBe("duplicate");
      expect(press("G", { ...mod, shiftKey: true })).toBe("ungroup");
    }
  });

  test("text composition is ignored; other alphabets use the key position", () => {
    expect(press("n", { isComposing: true })).toBeNull();
    expect(press("т", { code: "KeyN" })).toBe("note");
  });
});

test("an animated zoom keeps its anchor still on every frame", () => {
  const from = { panX: 40, panY: -20, zoom: 0.5 };
  const anchor = { x: 300, y: 200 };
  const world = (v: typeof from) => [anchor.x / v.zoom - v.panX, anchor.y / v.zoom - v.panY];
  const [x, y] = world(from);
  const to = { zoom: 2, panX: anchor.x / 2 - x, panY: anchor.y / 2 - y };
  for (const t of [0.1, 0.5, 0.9, 1]) {
    const at = world(viewportBetween(from, to, t));
    expect(at[0]).toBeCloseTo(x);
    expect(at[1]).toBeCloseTo(y);
  }
});

test("a duplicate keeps the content and drops identity and trash state", () => {
  const note: NoteData = {
    _id: "a",
    _creationTime: 1,
    userId: "u",
    boardId: "b",
    title: "T",
    description: "<p>x</p>",
    color: "pink",
    x: 1,
    y: 2,
    width: 300,
    height: 200,
    zIndex: 4,
    trashed: true,
    trashedAt: 5,
    kind: "link",
    href: "https://example.com",
  };
  expect(copyArgs(note, 24, 9)).toEqual({
    boardId: "b",
    title: "T",
    description: "<p>x</p>",
    color: "pink",
    x: 25,
    y: 26,
    width: 300,
    height: 200,
    zIndex: 9,
    kind: "link",
    href: "https://example.com",
  });
});
