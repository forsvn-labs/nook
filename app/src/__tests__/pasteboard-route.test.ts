import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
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
  expect(src("../components/canvas/BoardWorkspace.tsx")).toContain(
    "Drop, paste, or click for a note.",
  );
});

test("copy and save sit on notes, typed cards, and the selection toolbar", () => {
  expect(src("../components/notes/StickyNote.tsx")).toContain("CardExportActions");
  expect(src("../components/cards/CanvasCard.tsx")).toContain("CardExportActions");
  const toolbar = src("../components/notes/BulkActionToolbar.tsx");
  expect(toolbar).toContain("copyCardsToClipboard");
  expect(toolbar).toContain("saveCardsToFiles");
});

test("the marketing hero canvas is gone", () => {
  expect(existsSync(join(import.meta.dir, "../components/pages/LandingHeroCanvas.tsx"))).toBe(false);
});

test("guest board and about page modules load", async () => {
  await expect(import("../components/board/GuestBoard")).resolves.toBeDefined();
  await expect(import("../components/pages/LandingPage")).resolves.toBeDefined();
});
