import { describe, expect, test } from "bun:test";
import {
  BOARD_PACK_FORMAT,
  buildBoardPack,
  fileLooksLikeBoardPack,
  isBoardPack,
  materializeBoardPack,
  packFilename,
  parseBoardPack,
  type BoardPack,
} from "../lib/board-pack";
import { GUEST_BOARD_ID } from "../lib/guest-store";

const pack: BoardPack = {
  format: BOARD_PACK_FORMAT,
  version: 1,
  exportedAt: "2026-09-18T00:00:00.000Z",
  board: { name: "Desk" },
  viewport: { panX: 12, panY: -4, zoom: 1.2 },
  groups: [{
    id: "g1",
    title: "space",
    x: 10,
    y: 20,
    width: 400,
    height: 300,
    noteIds: ["old-1"],
  }],
  notes: [{
    id: "old-1",
    title: "hello",
    color: "yellow",
    x: 40,
    y: 50,
    width: 240,
    height: 240,
    zIndex: 1,
    createdAt: 1,
    fields: { kind: "note" },
  }],
};

describe("board pack", () => {
  test("accepts a nook file by name", () => {
    expect(fileLooksLikeBoardPack(new File(["{}"], "desk.nook.json"))).toBe(true);
    expect(fileLooksLikeBoardPack(new File(["{}"], "notes.txt"))).toBe(false);
  });

  test("parseBoardPack rejects other JSON", () => {
    expect(() => parseBoardPack("{}")).toThrow("Nook board");
    expect(isBoardPack(pack)).toBe(true);
  });

  test("materialize remaps ids and can offset an import onto an existing board", () => {
    const imported = materializeBoardPack(pack, GUEST_BOARD_ID, {
      existingCount: 1,
      offsetX: 72,
      offsetY: 72,
    });
    expect(imported.notes).toHaveLength(1);
    expect(imported.notes[0]._id).not.toBe("old-1");
    expect(imported.notes[0].x).toBe(112);
    expect(imported.notes[0].y).toBe(122);
    expect(imported.groups[0].noteIds).toEqual([imported.notes[0]._id]);
    expect(imported.viewport).toEqual({ panX: 12, panY: -4, zoom: 1.2 });
    expect(imported.skipped).toBe(0);
  });

  test("materialize respects the 50-card ceiling", () => {
    const imported = materializeBoardPack(pack, GUEST_BOARD_ID, { existingCount: 50 });
    expect(imported.notes).toHaveLength(0);
    expect(imported.skipped).toBe(1);
  });

  test("filename is a downloadable nook json", () => {
    expect(packFilename("My Desk")).toBe("my-desk.nook.json");
  });
});

describe("board files are an untrusted input boundary", () => {
  const parse = <T>(value: T) => parseBoardPack(JSON.stringify(value));
  test.each([
    { _id: "attacker-id" }, { userId: "another-user" }, { boardId: "another-board" },
    { trashed: true }, { x: "broken" }, { title: { unexpected: "object" } },
    { kind: "unknown" }, { mime: 42 }, { fileSize: -1 }, { aspectRatio: 0 },
    { href: "javascript:alert(1)" }, { unfurlImage: "file:///etc/passwd" },
  ])("rejects invalid or reserved card metadata: %j", (fields) => {
    expect(() => parse({ ...pack, notes: [{ ...pack.notes[0], fields }] })).toThrow("Nook board");
  });
  test.each([null, { zoom: 1 }, { panX: "0", panY: 0, zoom: 1 }, { panX: 0, panY: 0, zoom: 0 }])(
    "rejects malformed viewport %j", (viewport) => {
      expect(() => parse({ ...pack, viewport })).toThrow("Nook board");
    },
  );
  test("rejects duplicate source IDs rather than assigning a group to the wrong card", () => {
    expect(() => parse({ ...pack, notes: [pack.notes[0], pack.notes[0]] })).toThrow("Nook board");
  });
  test("rejects nonpositive card and group dimensions", () => {
    expect(() => parse({ ...pack, notes: [{ ...pack.notes[0], width: -10 }] })).toThrow("Nook board");
    expect(() => parse({ ...pack, groups: [{ ...pack.groups[0], height: 0 }] })).toThrow("Nook board");
  });
  test("rejects wrong description and blob shapes before adding cards", () => {
    for (const patch of [{ description: {} }, { fields: [] }, { blob: { dataUrl: 1 } }]) {
      expect(() => parse({ ...pack, notes: [{ ...pack.notes[0], ...patch }] })).toThrow("Nook board");
    }
  });
  test("rejects undecodable media instead of silently importing a card without its file", () => {
    const imported = parse({ ...pack, notes: [{ ...pack.notes[0], blob: { mime: "image/png", dataUrl: "data:image/png;base64,%%%" } }] });
    expect(() => materializeBoardPack(imported, GUEST_BOARD_ID)).toThrow();
  });
  test("valid media survives a portable board round trip with newly generated IDs", async () => {
    const imported = materializeBoardPack(parse({ ...pack, notes: [{ ...pack.notes[0],
      fields: { kind: "image", mime: "image/png", fileName: "fixture.png" },
      blob: { mime: "image/png", dataUrl: "data:image/png;base64,AQIDBA==" },
    }] }), GUEST_BOARD_ID);
    expect(imported.blobs[0].id).toBe(imported.notes[0]._id);
    expect([...new Uint8Array(await imported.blobs[0].blob.arrayBuffer())]).toEqual([1, 2, 3, 4]);
  });
});

test("exporting text cards does not touch IndexedDB", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  let opens = 0;
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: {
    open: () => { opens++; throw new Error("Text export should not require a database"); },
  } });
  try {
    const imported = materializeBoardPack(pack, GUEST_BOARD_ID);
    const exported = await buildBoardPack({ name: "Text", notes: imported.notes, groups: [], viewport: pack.viewport });
    expect(exported.notes).toHaveLength(1);
    expect(opens).toBe(0);
  } finally {
    if (original) Object.defineProperty(globalThis, "indexedDB", original);
    else delete globalThis.indexedDB;
  }
});

test("imported media uses the decoded blob MIME rather than an untrusted PDF label", () => {
  const imported = materializeBoardPack({ ...pack, notes: [{ ...pack.notes[0],
    fields: { kind: "document", mime: "application/pdf", fileName: "fixture.pdf" },
    blob: { mime: "application/pdf", dataUrl: "data:text/html,%3Cp%3EFixture%3C%2Fp%3E" },
  }] }, GUEST_BOARD_ID);
  expect(imported.blobs[0].blob.type.split(";")[0]).toBe("text/html");
  expect(imported.notes[0].mime).toBe(imported.blobs[0].blob.type);
});

test('export refuses a media card whose original bytes are missing', async () => {
  const imported = materializeBoardPack({ ...pack, notes: [{ ...pack.notes[0], fields: { kind: 'image', mime: 'image/png' } }] }, GUEST_BOARD_ID);
  await expect(buildBoardPack({ name: 'Missing', notes: imported.notes, groups: [], viewport: pack.viewport })).rejects.toThrow('missing');
});

test('portable files do not disclose backend storage identifiers', async () => {
  const imported = materializeBoardPack(pack, GUEST_BOARD_ID);
  imported.notes[0].storageId = 'private-backend-id';
  const result = await buildBoardPack({ name: 'Text', notes: imported.notes, groups: [], viewport: pack.viewport });
  expect(result.notes[0].fields.storageId).toBeUndefined();
});
