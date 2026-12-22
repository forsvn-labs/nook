import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { matchPath } from "../lib/router";

function src(relative: string): string {
  return readFileSync(join(import.meta.dir, relative), "utf8");
}

test("the board is the root path, not /home", () => {
  expect(matchPath("/", "/")).toEqual({});
  expect(matchPath("/home", "/")).toBeNull();
  expect(matchPath("/home", "/home")).toEqual({});
});

test("App serves the board at / and about at /home", () => {
  const app = src("../App.tsx");
  expect(app).toContain('if (path === "/") return <RootRoute />');
  expect(app).toContain('if (path === "/home") return <LandingPage />');
  expect(app.includes('if (path === "/") return <LandingPage />')).toBe(false);
});

test("guest empty canvas is one pasteboard action", () => {
  const workspace = src("../components/canvas/BoardWorkspace.tsx");
  expect(workspace).toContain("theme.empty.title");
  expect(workspace).toContain("onAddNote");
  expect(workspace).toContain("onPaste");
  expect(workspace).toContain("onChooseFiles");
});

test("canvas chrome keeps paste, space, and note after the first card", () => {
  const chrome = src("../components/canvas/CanvasControls.tsx");
  expect(chrome).toContain("onCreateSpace");
  expect(chrome).toContain("New drop space");
  expect(src("../components/canvas/BoardWorkspace.tsx")).toContain(
    "onCreateSpace={() => createSpace(false)}",
  );
});

test("copy and save sit on notes, typed cards, and the selection toolbar", () => {
  expect(src("../components/cards/CardToolbar.tsx")).toContain("CardExportActions");
  expect(src("../components/notes/StickyNote.tsx")).toContain("<CardToolbar");
  expect(src("../components/cards/CanvasCard.tsx")).toContain("<CardToolbar");
  const toolbar = src("../components/notes/BulkActionToolbar.tsx");
  expect(toolbar).toContain("copyCardsToClipboard");
  expect(toolbar).toContain("saveCardsToFiles");
});

test("production build can ship the guest pasteboard without Convex", () => {
  const build = src("../../build.ts");
  expect(build).toContain("guest pasteboard only");
  expect(build.includes("BUN_PUBLIC_CONVEX_URL is not set")).toBe(false);
});
