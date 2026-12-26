import { expect, test } from "@playwright/test";
import { themeBoard } from "./theme-board";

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

  const board = themeBoard();
  const pdf = board.notes.find((note) => note.fields.kind === "document")!;
  const notes = Array.from({ length: 50 }, (_, i) => ({
    ...pdf,
    id: String(i),
    title: `Map ${i}`,
    x: 60 + (i % 10) * 250,
    y: 150 + Math.floor(i / 10) * 220,
  }));
  // A broken file must not prevent the other pages from rendering.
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
