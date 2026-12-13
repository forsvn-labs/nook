import { expect } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { buildBoardPack, materializeBoardPack, parseBoardPack } from "../lib/board-pack";
import { IDBFactory } from "fake-indexeddb";
import { themeBoard } from "../../e2e/theme-board";
import { putGuestBlobs } from "../lib/guest-blobs";
import { GUEST_NOTE_LIMIT } from "../lib/guest-store";
import { resolveTheme, themes } from "../themes";
import { readChoice, saveChoice } from "../themes/preferences";
import type { NoteData } from "../lib/note-context";

const budget = { seed: 20261213, maxRuns: 64 };
const viewport = { panX: -2, panY: 33, zoom: 1 };

propTest(
  "v1 preserves empty fields and zero stacking order",
  budget,
  property(gen.string({ maxLength: 16 }), gen.int({ min: 0, max: 10 }), async (title, zIndex) => {
    const note = {
      _id: "n",
      _creationTime: 1,
      title,
      zIndex,
      description: "<p>Tiếng Việt</p>",
      color: "yellow",
      x: 0,
      y: -1,
      width: 210,
      height: 170,
      userId: "guest",
      boardId: "test",
      trashed: false,
    };
    const packed = await buildBoardPack({ name: "Nook", viewport, groups: [], notes: [note] });
    const [restored] = materializeBoardPack(parseBoardPack(JSON.stringify(packed)), "test").notes;
    expect(restored.title, "verbatim title").toBe(title);
    expect(restored.zIndex, "stacking order").toBe(zIndex);
    // PBT_REPLAY=tpbt1_VFBCVAEAqjRmpJ31cu0CAAIAAAsAAwAAAQEAAQABAYA71dA
  }).example(["", 0]),
);

propTest(
  "v1 preserves empty optional preview metadata",
  budget,
  property(gen.string({ maxLength: 32 }), async (value) => {
    const note = {
      _id: "n",
      _creationTime: 1,
      title: "Hồ",
      zIndex: 1,
      color: "blue",
      x: 0,
      y: 0,
      width: 240,
      height: 240,
      userId: "guest",
      boardId: "test",
      trashed: false,
      textPreview: value,
      htmlAlt: value,
      fileName: value,
      unfurlDescription: value,
    };
    const pack = await buildBoardPack({ name: "Nook", viewport, groups: [], notes: [note] });
    const [restored] = materializeBoardPack(parseBoardPack(JSON.stringify(pack)), "test").notes;
    expect({ ...restored, _id: note._id }, "exact preview metadata").toEqual(note);
    // PBT_REPLAY=tpbt1_VFBCVAEA8WoTbl6m0CkBAAIAAgAAAQEAASGuXls
  }).example([""]),
);

const source = themeBoard().notes;
const coordinate = gen.int({ min: -16000, max: 16000 }).map((n) => n / 8);
const size = gen.int({ min: 32, max: 1024 });
const letter = gen.constantFrom(
  "ồ",
  "Đ",
  "ệ",
  "ơ",
  "ă",
  "ỵ",
  "Ư",
  "e\u0302\u0301",
  " ",
  "🐯",
  "\n",
  "&",
  "<",
  '"',
);
const card = gen.record({
  type: gen.int({ min: 0, max: source.length - 1 }),
  x: coordinate,
  y: coordinate,
  width: size,
  height: size,
  stack: gen.int({ min: 0, max: 10 }),
  overlap: gen.bool(),
  suffix: gen.stringOf(letter, { maxLength: 18 }),
});
const dense = Array.from({ length: 300 }, (_, i) => ({
  type: i % source.length,
  x: -2.25,
  y: i / 4,
  width: 180 + i,
  height: 200,
  stack: i % 3,
  overlap: true,
  suffix: "Tép ơi!",
}));

// Bun has Blob but no FileReader. Supply only its data URL conversion.
class Reader {
  result: string;
  onload: () => void;
  onerror: () => void;
  error: unknown;
  async readAsDataURL(blob: Blob) {
    try {
      this.result = `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString("base64")}`;
    } catch (error) {
      this.error = error;
      this.onerror();
      return;
    }
    this.onload();
  }
}

const board = gen
  .int({ min: 0, max: 300 })
  .flatMap((n) => gen.array(card, { minLength: n, maxLength: n }));
propTest(
  "theme cycles and v1 exports preserve generated boards",
  { seed: 20261213, maxRuns: 24 },
  property(board, async (cards, cx) => {
    const boardId = "tear-board";
    const storage = new Map<string, string>();
    const globals = {
      indexedDB: new IDBFactory(),
      FileReader: Reader,
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    };
    const saved = Object.keys(globals).map(
      (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
    );
    try {
      for (const [key, value] of Object.entries(globals))
        Object.defineProperty(globalThis, key, { configurable: true, value });
      const blobs: { id: string; blob: Blob }[] = [];
      const notes: NoteData[] = cards.map((c, i) => {
        const n = source[c.type],
          id = `n${i}`;
        if (n.blob)
          blobs.push({
            id,
            blob: new Blob(
              [Uint8Array.from(atob(n.blob.dataUrl.split(",")[1]), (v) => v.charCodeAt(0))],
              { type: n.blob.mime },
            ),
          });
        return {
          ...n.fields,
          ...(n.blob && { mime: n.blob.mime }),
          _id: id,
          _creationTime: i,
          boardId,
          userId: "guest",
          trashed: false,
          x: c.overlap ? 0 : c.x,
          y: c.overlap ? 0 : c.y,
          width: c.width,
          height: c.height,
          zIndex: c.stack,
          color: n.color,
          title:
            n.id === "color" ? `#${c.width.toString(16).padStart(6, "0")}` : n.title + c.suffix,
          description: n.description,
        };
      });
      await putGuestBlobs(blobs);
      const groups = notes.length
        ? [
            {
              id: "g",
              title: "Hồ đêm",
              x: 0,
              y: 0,
              width: 700,
              height: 500,
              noteIds: notes.map((n) => n._id),
            },
          ]
        : [];
      const input = { name: "Góc nhỏ", notes, groups, viewport };
      const before = JSON.stringify(input);
      let bytes: string | undefined;
      for (const id of [undefined, ...themes.map((t) => t.id), undefined]) {
        saveChoice(boardId, id);
        const themeId = readChoice(boardId);
        expect(resolveTheme(themeId, false).id, "selected appearance").toBe(
          id ?? "squishy-toy-box",
        );
        const pack = await buildBoardPack({ ...input, themeId });
        const json = JSON.stringify(pack);
        const parsed = parseBoardPack(json);
        expect(JSON.stringify(parsed), "exact v1 bytes").toBe(json);
        expect(parsed.board, "optional theme").toEqual(
          id ? { name: input.name, themeId: id } : { name: input.name },
        );
        const data = JSON.stringify([parsed.notes, parsed.groups, parsed.viewport]);
        bytes ??= data;
        expect(data === bytes, "unchanged media, geometry and text").toBe(true);
        expect(JSON.stringify(input) === before, "source untouched").toBe(true);
        const imported = materializeBoardPack(parsed, boardId);
        expect(imported.skipped, "explicit capacity overflow").toBe(
          Math.max(0, notes.length - GUEST_NOTE_LIMIT),
        );
        expect(imported.viewport, "viewport").toEqual(viewport);
        // Import rekeys cards. Check all pages of larger files without lifting the guest limit.
        for (let start = 0; start < notes.length; start += GUEST_NOTE_LIMIT) {
          const part = start
            ? materializeBoardPack({ ...parsed, notes: parsed.notes.slice(start) }, boardId)
            : imported;
          expect(part.groups[0].noteIds, "rekeyed group membership").toEqual(
            part.notes.map((n) => n._id),
          );
          expect(part.notes.length, "page count").toBe(
            Math.min(notes.length - start, GUEST_NOTE_LIMIT),
          );
          for (const [i, n] of part.notes.entries()) {
            const original = notes[start + i];
            expect({ ...n, _id: original._id }, "all card fields").toEqual(original);
          }
          expect(part.blobs.length, "no missing media").toBe(
            cards.slice(start, start + part.notes.length).filter((c) => source[c.type].blob).length,
          );
          for (const entry of part.blobs) {
            const index = part.notes.findIndex((n) => n._id === entry.id);
            expect(
              Buffer.from(await entry.blob.arrayBuffer()).toString("base64"),
              "media bytes",
            ).toBe(source[cards[start + index].type].blob!.dataUrl.split(",")[1]);
          }
        }
      }
      cx.collect(cards.length > 50 ? "overflow" : cards.length ? "guest" : "empty");
    } finally {
      saveChoice(boardId, undefined);
      for (const [key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else Reflect.deleteProperty(globalThis, key);
      }
    }
  })
    .example([[]])
    .example([dense.slice(0, 50)])
    .example([dense.slice(0, 51)])
    .example([dense]),
);

propTest(
  "unknown theme IDs use the OS default",
  budget,
  property(gen.string({ maxLength: 80 }), gen.bool(), (value, dark) => {
    const id = `unknown-${value}`;
    expect(resolveTheme(id, dark).id, "fallback").toBe(dark ? "night-pond" : "squishy-toy-box");
  }),
);
