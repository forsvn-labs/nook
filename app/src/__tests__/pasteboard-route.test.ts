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
  const workspace = src("../components/canvas/BoardWorkspace.tsx");
  expect(workspace).toContain("Drop, paste, or click for a note.");
  expect(workspace).toContain("+ note");
  expect(workspace).toContain("onPaste");
  expect(workspace).toContain("New drop space");
});

test("canvas chrome keeps paste, space, and note after the first card", () => {
  const chrome = src("../components/canvas/CanvasControls.tsx");
  expect(chrome).toContain("onCreateSpace");
  expect(chrome).toContain("New drop space");
  expect(src("../components/canvas/BoardWorkspace.tsx")).toContain("onCreateSpace={() => createSpace(false)}");
});

test("first visit is cream light, not OS dark", () => {
  const theme = src("../lib/theme.tsx");
  const html = src("../index.html");
  expect(theme).not.toContain("prefers-color-scheme");
  expect(html).not.toContain("prefers-color-scheme");
  expect(theme).toContain("return 'light'");
  expect(src("../styles/fonts.css")).toContain("fraunces-latin-soft-normal.woff2");
});

test("copy and save are notebook tools, not grey icon buttons", () => {
  expect(src("../components/cards/CardExportActions.tsx")).toContain("notebook-tool");
  expect(src("../components/cards/CardExportActions.tsx")).toContain("copy");
  expect(src("../components/cards/CardExportActions.tsx")).toContain("save");
});

test("about page is a cream paper reprint", () => {
  const landing = src("../components/pages/LandingPage.tsx");
  expect(landing).toContain("canvas-grid");
  expect(landing).toContain("room to think.");
  expect(landing).toContain("open the board");
  expect(landing).toContain("'SOFT' 100");
});

test("guest Nook mark is an index card", () => {
  const guest = src("../components/board/GuestBoard.tsx");
  expect(guest).toContain("shadow-[var(--shadow-sticky)]");
  expect(guest).toContain("border-2 border-border bg-card");
  expect(guest.includes("rounded-full")).toBe(false);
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

test("production build can ship the guest pasteboard without Convex", () => {
  const build = src("../../build.ts");
  expect(build).toContain("guest pasteboard only");
  expect(build.includes("BUN_PUBLIC_CONVEX_URL is not set")).toBe(false);
});
