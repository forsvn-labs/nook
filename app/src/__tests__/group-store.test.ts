import { describe, expect, test, beforeEach } from "bun:test";

if (typeof globalThis.localStorage === "undefined") {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
      clear: () => { store.clear(); },
    },
  });
}

import {
  boundsForNotes,
  encloseRects,
  groupAtPoint,
  useGroupStore,
} from "../lib/group-store";
import { GUEST_BOARD_ID } from "../lib/guest-store";

beforeEach(() => {
  localStorage.clear();
  useGroupStore.getState().loadForBoard(GUEST_BOARD_ID);
  useGroupStore.setState({ groups: [] });
});

describe("drop spaces", () => {
  test("createGroup stores a space on the current board", () => {
    const id = useGroupStore.getState().createGroup({
      title: "inbox",
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      noteIds: ["a"],
    });
    const group = useGroupStore.getState().groups[0];
    expect(group.id).toBe(id);
    expect(group.title).toBe("inbox");
    expect(group.noteIds).toEqual(["a"]);
  });

  test("setNoteMembership moves a card between spaces", () => {
    const first = useGroupStore.getState().createGroup({
      title: "one",
      x: 0, y: 0, width: 200, height: 200, noteIds: ["n1"],
    });
    const second = useGroupStore.getState().createGroup({
      title: "two",
      x: 300, y: 0, width: 200, height: 200, noteIds: [],
    });
    useGroupStore.getState().setNoteMembership(["n1"], second);
    const groups = useGroupStore.getState().groups;
    expect(groups.find((group) => group.id === first)?.noteIds).toEqual([]);
    expect(groups.find((group) => group.id === second)?.noteIds).toEqual(["n1"]);
  });

  test("groupAtPoint prefers the topmost overlapping space", () => {
    const groups = [
      { id: "back", title: "back", x: 0, y: 0, width: 200, height: 200, noteIds: [] },
      { id: "front", title: "front", x: 50, y: 50, width: 200, height: 200, noteIds: [] },
    ];
    expect(groupAtPoint(groups, 60, 60)?.id).toBe("front");
    expect(groupAtPoint(groups, 10, 10)?.id).toBe("back");
  });

  test("boundsForNotes pads a selection", () => {
    const bounds = boundsForNotes([{ x: 100, y: 100, width: 100, height: 100 }], 20);
    expect(bounds).toEqual({ x: 80, y: 80, width: 140, height: 140 });
  });

  test("encloseRects grows a space only when a card sits outside it", () => {
    const group = {
      id: "space",
      title: "space",
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      noteIds: [],
    };
    expect(encloseRects(group, [{ x: 40, y: 40, width: 100, height: 100 }])).toEqual({
      x: 0, y: 0, width: 400, height: 300,
    });
    const grown = encloseRects(group, [{ x: 380, y: 40, width: 100, height: 100 }]);
    expect(grown.width).toBeGreaterThan(400);
    expect(grown.x).toBe(0);
  });
});
