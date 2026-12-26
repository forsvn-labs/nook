import { expect, spyOn, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { IDBObjectStore } from "fake-indexeddb";
import { putGuestBlob } from "../lib/guest-blobs";
import { withUploadedGuestBlobs } from "../lib/guest-migration";
import type { NoteData } from "../lib/note-context";

function notes(count: number): NoteData[] {
  return Array.from({ length: count }, (_, i) => ({
    _id: String(i),
    _creationTime: 1,
    userId: "guest",
    boardId: "guest-board",
    title: String(i),
    color: "yellow",
    x: i,
    y: 0,
    width: 240,
    height: 180,
    zIndex: i,
    trashed: false,
    kind: i % 2 ? "note" : undefined,
  }));
}

async function offline(): Promise<string> {
  throw new Error("offline");
}

propTest(
  "text migration checks at most one key for the whole empty store",
  { seed: 4231, maxRuns: 50 },
  property(gen.int({ min: 2, max: 50 }), async (count) => {
    const input = notes(count);
    const open = spyOn(indexedDB, "open");
    const keys = spyOn(IDBObjectStore.prototype, "getAllKeys");
    try {
      const output = await withUploadedGuestBlobs(input, offline);
      expect(output, "same cards in order").toEqual(input);
      expect(output, "independent result").not.toBe(input);
      expect(open, "one database open").toHaveBeenCalledTimes(1);
      expect(keys.mock.calls, "bounded key lookup").toEqual([[undefined, 1]]);
    } finally {
      keys.mockRestore();
      open.mockRestore();
    }
  }),
);

test("a later migration sees bytes on a legacy text note and stops on upload failure", async () => {
  const input = notes(3);
  await withUploadedGuestBlobs(input, offline);
  await putGuestBlob(input[2]._id, new Blob(["legacy"]));
  await expect(withUploadedGuestBlobs(input, offline)).rejects.toThrow("offline");
});

test("an aborted storage check cannot pass as an empty store", async () => {
  const read = IDBObjectStore.prototype.getAllKeys;
  const keys = spyOn(IDBObjectStore.prototype, "getAllKeys").mockImplementation(function (
    this: IDBObjectStore,
    query,
    count,
  ) {
    const request = read.call(this, query, count);
    this.transaction.abort();
    return request;
  });
  try {
    await expect(withUploadedGuestBlobs(notes(2), offline)).rejects.toThrow();
  } finally {
    keys.mockRestore();
  }
});

test("a batch with missing media still fails and skipped notes need no storage", async () => {
  const input = notes(2);
  input[1].kind = "image";
  await expect(withUploadedGuestBlobs(input, offline)).rejects.toThrow("Original media is missing");
  input[1].storageId = "uploaded";
  input[0].trashed = true;
  const open = spyOn(indexedDB, "open");
  try {
    expect(await withUploadedGuestBlobs(input, offline)).toEqual(input);
    expect(open).not.toHaveBeenCalled();
  } finally {
    open.mockRestore();
  }
});
