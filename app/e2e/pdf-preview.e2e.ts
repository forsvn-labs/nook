import { expect, test, type Page } from "@playwright/test";
import { themeBoard } from "./theme-board";

async function openPdfs(page: Page, count: number, brokenFirst = false) {
  const board = themeBoard();
  const pdf = board.notes.find((note) => note.fields.kind === "document")!;
  const notes = Array.from({ length: count }, (_, i) => ({
    ...pdf,
    id: String(i),
    title: `Map ${i}`,
    x: 60 + (i % 10) * 250,
    y: 150 + Math.floor(i / 10) * 220,
  }));
  if (brokenFirst)
    notes[0].blob = { mime: "application/pdf", dataUrl: "data:application/pdf;base64,YmFk" };

  await page.goto("/");
  await page
    .getByLabel("Open a Nook file", { exact: true })
    .first()
    .setInputFiles({
      name: "maps.nook.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ ...board, notes })),
    });
}

test("guest PDF previews share at most four workers and release them after reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let started = 0;
  let live = 0;
  page.on("worker", (worker) => {
    if (!worker.url().endsWith("/pdf.worker.min.mjs")) return;
    started++;
    live++;
    worker.on("close", () => live--);
  });

  // A broken file must not prevent the other pages from rendering.
  await openPdfs(page, 50, true);
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(page.locator(".file-page canvas:not([hidden])")).toHaveCount(49);
    await expect.poll(() => live).toBe(0);
    expect(started).toBeGreaterThan(0);
    expect(started).toBeLessThanOrEqual(4);
    expect(errors).toEqual([]);
    started = 0;
  }
});

test("deleting a pending PDF lets the other previews finish and releases all workers", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route("**/pdf.worker.min.mjs", async (route) => {
    requests++;
    await gate;
    await route.continue();
  });

  // The first and fifth PDFs share a worker. Remove the first before it starts.
  try {
    await openPdfs(page, 5);
    await expect.poll(() => requests).toBe(4);
    await expect(page.locator(".file-page canvas[hidden]")).toHaveCount(5);
    await page.getByRole("group", { name: /^document card, Map 0/ }).press("Delete");
    await expect(page.locator("[data-note-id]")).toHaveCount(4);
  } finally {
    release();
  }
  await expect(page.locator(".file-page canvas:not([hidden])")).toHaveCount(4);
  await expect
    .poll(() => page.workers().filter((w) => w.url().endsWith("/pdf.worker.min.mjs")).length)
    .toBe(0);
  expect(errors).toEqual([]);
});
