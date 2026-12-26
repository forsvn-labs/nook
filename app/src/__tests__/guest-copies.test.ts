import { expect, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { guestNoteCopies } from "../lib/card-copy";
import type { NoteData } from "../lib/note-context";

const note: NoteData = {
  _id: "source",
  _creationTime: 1,
  userId: "guest",
  boardId: "guest-board",
  trashed: false,
  title: "",
  description: "<p>Notes</p>",
  color: "pink",
  x: -10,
  y: 7,
  width: 240,
  height: 200,
  zIndex: 3,
};

propTest(
  "guest copies keep the ordered content and get fresh identities above the board",
  { seed: 20261226, maxRuns: 64 },
  property(gen.array(gen.string({ maxLength: 16 }), { minLength: 2, maxLength: 25 }), (titles) => {
    const sources = titles.map((title, i) => ({
      ...note,
      _id: String(i),
      title,
      zIndex: i,
      textPreview: String(i),
      kind: i % 2 ? ("note" as const) : undefined,
    }));
    const copies = guestNoteCopies(sources, 24, 40)!;
    const allIds = [...sources, ...copies].map((n) => n._id);
    expect(new Set(allIds).size, "unique ids").toBe(2 * titles.length);
    for (const [i, copy] of copies.entries()) {
      expect(copy, "same content with new geometry and identity").toEqual({
        ...sources[i],
        _id: expect.any(String),
        _creationTime: expect.any(Number),
        x: 14,
        y: 31,
        zIndex: 41 + i,
      });
    }
  }).example([["", "  Hồ  "]]),
);

test("single, signed-in and mixed media selections use the original create path", () => {
  expect(guestNoteCopies([note], 0, 3)).toBeNull();
  expect(guestNoteCopies([note, { ...note, boardId: "signed-in" }], 0, 3)).toBeNull();
  expect(guestNoteCopies([note, { ...note, kind: "image" }], 0, 3)).toBeNull();
});
