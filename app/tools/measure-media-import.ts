import { chromium } from "@playwright/test";
import { resolve, sep, extname } from "node:path";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";

const root = resolve(process.env.NOOK_PREVIEW_DIR ?? "dist");
const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(
    new URL(request.url ?? "/", "http://127.0.0.1:4180").pathname,
  );
  const path = resolve(root, `.${pathname}`);
  if (!path.startsWith(`${root}${sep}`) && path !== root) {
    response.writeHead(403).end();
    return;
  }
  const isFile =
    pathname !== "/" &&
    (await stat(path)
      .then((value) => value.isFile())
      .catch(() => false));
  const target = isFile ? path : resolve(root, "index.html");
  response.setHeader(
    "Content-Type",
    extname(target) === ".js"
      ? "text/javascript"
      : extname(target) === ".css"
        ? "text/css"
        : extname(target) === ".html"
          ? "text/html"
          : "application/octet-stream",
  );
  response.end(await readFile(target));
});
await new Promise<void>((resolve) => server.listen(4180, "127.0.0.1", resolve));
const browser = await chromium.launch({ channel: process.env.CI ? undefined : "chrome" });
try {
  const counts: number[] = [];
  const timings: number[] = [];
  const storageTimings: number[] = [];
  const sampleCount = Number(process.env.NOOK_BENCH_SAMPLES ?? 9);
  for (let sample = 0; sample <= sampleCount; sample++) {
    const context = await browser.newContext({
      reducedMotion: "reduce",
      viewport: { width: 1280, height: 900 },
    });
    await context.addInitScript(() => localStorage.setItem("nook.theme.asked", "1"));
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return url.hostname === "127.0.0.1" || ["blob:", "data:"].includes(url.protocol)
        ? route.continue()
        : route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    await page.goto("http://127.0.0.1:4180");
    const notes = Array.from({ length: 50 }, (_, i) => ({
      id: `n${i}`,
      title: `Fixture ${i}`,
      description: "<p>A text-only research note.</p>",
      color: "yellow",
      x: i * 10,
      y: i * 10 + 120,
      width: 240,
      height: 240,
      zIndex: i + 1,
      createdAt: 1,
      fields: { kind: "document", mime: "application/octet-stream", fileName: `file-${i}.bin` },
      blob: {
        mime: "application/octet-stream",
        dataUrl: `data:application/octet-stream;base64,${Buffer.alloc(65536, i).toString("base64")}`,
      },
    }));
    const pack = {
      format: "nook.board",
      version: 1,
      exportedAt: new Date().toISOString(),
      board: { name: "Benchmark" },
      viewport: { panX: 0, panY: 0, zoom: 1 },
      groups: [],
      notes,
    };
    await page.evaluate(() => {
      const open = indexedDB.open.bind(indexedDB);
      let count = 0;
      indexedDB.open = (...args) => {
        count++;
        return open(...args);
      };
      let firstWrite = 0;
      let lastCommit = 0;
      const transaction = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (...args) {
        const tx = transaction.apply(this, args);
        if (args[1] === "readwrite") {
          if (!firstWrite) firstWrite = performance.now();
          tx.addEventListener("complete", () => {
            lastCommit = performance.now();
          });
        }
        return tx;
      };
      Object.assign(window, {
        readNookOpens: () => count,
        readNookStorageMs: () => lastCommit - firstWrite,
      });
    });
    const start = performance.now();
    await page
      .getByLabel("Open a Nook file", { exact: true })
      .first()
      .setInputFiles({
        name: "fixture.nook.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(pack)),
      });
    await page.waitForFunction(() => document.querySelectorAll("[data-note-id]").length === 50);
    const elapsed = performance.now() - start;
    await page.waitForTimeout(100);
    if (sample > 0) {
      timings.push(elapsed);
      // SAFETY: this isolated benchmark installs the timer above.
      storageTimings.push(
        await page.evaluate(() =>
          (window as Window & { readNookStorageMs: () => number }).readNookStorageMs(),
        ),
      );
      // SAFETY: this isolated benchmark installs readNookOpens above.
      counts.push(
        await page.evaluate(() =>
          (window as Window & { readNookOpens: () => number }).readNookOpens(),
        ),
      );
    }
    await context.close();
  }
  const sorted = [...timings].sort((a, b) => a - b);
  const sortedStorage = [...storageTimings].sort((a, b) => a - b);
  console.log(
    JSON.stringify(
      {
        storageMedianMs: sortedStorage[Math.floor(sortedStorage.length / 2)],
        storageSamplesMs: storageTimings,
        scenario:
          "50 files of 64 KiB, import through file picker to 50 rendered cards, local Chrome",
        warmups: 1,
        sampleCount,
        medianMs: sorted[Math.floor(sorted.length / 2)],
        p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
        minMs: sorted[0],
        indexedDbOpensPerImport: counts,
        samplesMs: timings,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
