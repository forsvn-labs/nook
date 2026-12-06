import { expect, test } from "bun:test";
import { parseRefs, splitPaths, checkKinds } from "./pre-push";

const sha = "a".repeat(40),
  zero = "0".repeat(40);
test("deleting a branch needs no checkout validation", () => {
  expect(parseRefs(`(delete) ${zero} refs/heads/old ${sha}\n`)).toEqual([]);
});
test("new branches and multiple pushed refs retain their commit identities", () => {
  expect(
    parseRefs(
      `refs/heads/a ${sha} refs/heads/a ${zero}\nrefs/heads/b ${sha} refs/heads/b ${sha}\n`,
    ),
  ).toHaveLength(2);
});
test("malformed hook input fails closed", () => {
  expect(() => parseRefs("refs/heads/a missing refs/heads/a missing")).toThrow();
});
test("NUL-delimited filenames preserve spaces and newlines", () => {
  expect(splitPaths("app/a b.ts\0app/a\nb.ts\0")).toEqual(["app/a b.ts", "app/a\nb.ts"]);
});
test("deletions and dependency/config changes still require full consumer typechecking", () => {
  for (const file of ["app/deleted.ts", "app/package.json", "app/bun.lock", "app/tsconfig.json"]) {
    expect(checkKinds([file]).app).toBe(true);
  }
  expect(checkKinds(["scripts/ci/audit.ts"]).scripts).toBe(true);
  expect(checkKinds(["README.md"]).app).toBe(false);
});
