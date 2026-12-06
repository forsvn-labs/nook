import { expect, test } from "bun:test";
import { resolve } from "node:path";

// Tiptap breaks when two copies of a ProseMirror core package load: the editor
// schema comes from one copy and the serializer from the other, and opening a
// note crashes. Bun can keep stale nested copies after an update.
test("the lockfile resolves each ProseMirror package to one copy", async () => {
  const lock = await Bun.file(resolve(import.meta.dir, "../../bun.lock")).text();
  const nested = [...lock.matchAll(/^\s+"([^"]+\/prosemirror-[a-z-]+)":/gm)].map((m) => m[1]);
  expect(nested).toEqual([]);
});
