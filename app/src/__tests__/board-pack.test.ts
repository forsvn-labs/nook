import { describe, expect, test } from "bun:test";
import {
  BOARD_PACK_FORMAT,
  fileLooksLikeBoardPack,
  isBoardPack,
  materializeBoardPack,
  packFilename,
  parseBoardPack,
  type BoardPack,
} from "../lib/board-pack";
import { DEFAULT_CANVAS } from "../lib/constants";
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
    expect(DEFAULT_CANVAS.zoom).toBe(1);
  });
});
