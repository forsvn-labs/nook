import { test, expect, beforeEach } from "bun:test";
import {
  clearGuestBlobs,
  deleteGuestBlob,
  getGuestBlob,
  putGuestBlob,
} from "../lib/guest-blobs";

beforeEach(async () => {
  await clearGuestBlobs();
});

test("guest blob round-trip stores bytes by card id", async () => {
  const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const blob = new Blob([bytes], { type: "image/png" });
  await putGuestBlob("card-1", blob);

  const loaded = await getGuestBlob("card-1");
  expect(loaded).not.toBeNull();
  expect(loaded?.type).toBe("image/png");
  expect(loaded?.size).toBe(bytes.byteLength);
  const roundTrip = new Uint8Array(await loaded!.arrayBuffer());
  expect(Array.from(roundTrip)).toEqual(Array.from(bytes));
});

test("missing guest blobs return null", async () => {
  expect(await getGuestBlob("missing")).toBeNull();
});

test("deleteGuestBlob removes the payload", async () => {
  await putGuestBlob("card-2", new Blob(["hello"], { type: "text/plain" }));
  await deleteGuestBlob("card-2");
  expect(await getGuestBlob("card-2")).toBeNull();
});
