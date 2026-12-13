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
  const sampleCount = Number(process.env.NOOK_BENCH_SAMPLES ?? 15);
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
      fields: { kind: "note" },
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
    await page
      .getByLabel("Open a Nook file", { exact: true })
      .first()
      .setInputFiles({
        name: "fixture.nook.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(pack)),
      });
    await page.locator("[data-note-id]").last().waitFor();
    await page.evaluate(() => {
      const open = indexedDB.open.bind(indexedDB);
      let count = 0;
      indexedDB.open = (...args) => {
        count++;
        return open(...args);
      };
      Object.assign(window, { readNookOpens: () => count });
    });
    const downloaded = page.waitForEvent("download");
    const start = performance.now();
    await page.getByRole("button", { name: "download", exact: true }).click();
    const download = await downloaded;
    const stream = await download.createReadStream();
    let content = "";
    for await (const chunk of stream) content += chunk.toString();
    if (JSON.parse(content).notes.length !== 50) throw new Error("Export lost fixture notes");
    if (sample > 0) {
      timings.push(performance.now() - start);
      counts.push(
        await page.evaluate(() => {
          // SAFETY: the benchmark above installs this counter in its own isolated page.
          return (window as Window & { readNookOpens: () => number }).readNookOpens();
        }),
      );
    }
    await context.close();
  }
  const sorted = [...timings].sort((a, b) => a - b);
  console.log(
    JSON.stringify(
      {
        scenario: "50 text cards, local production build, Chrome, fresh fixture contexts",
        warmups: 1,
        sampleCount,
        medianMs: sorted[Math.floor(sorted.length / 2)],
        p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
        minMs: sorted[0],
        indexedDbOpensPerExport: counts,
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
