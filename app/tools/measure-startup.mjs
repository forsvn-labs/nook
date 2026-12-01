// Run after a guest production build. This compares the same files with and without module preloads.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createSecureServer } from "node:http2";
import { tmpdir } from "node:os";
import { extname, join, relative, resolve } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { chromium, devices } from "@playwright/test";

const root = resolve(process.env.NOOK_PREVIEW_DIR ?? "dist");
const pairs = Number(process.env.NOOK_BENCH_SAMPLES ?? 16);
assert(Number.isInteger(pairs) && pairs > 0);
const html = await readFile(join(root, "index.html"), "utf8");
const control = html.replace(/<link\b[^>]*\brel="modulepreload"[^>]*>/g, "");
assert.notEqual(html, control, "Build a candidate with module preloads first.");

const types = { ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const assets = new Map();
for (const file of await readdir(root, { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || file.name === "index.html") continue;
  const path = join(file.parentPath, file.name);
  const bytes = await readFile(path);
  const ext = extname(path);
  const compress = ext === ".js" || ext === ".css";
  const headers = { "content-type": types[ext] ?? "application/octet-stream" };
  if (compress) headers["content-encoding"] = "br";
  assets.set("/" + relative(root, path), { headers, body: compress ? brotliCompressSync(bytes) : bytes });
}
const pages = { baseline: brotliCompressSync(control), candidate: brotliCompressSync(html) };
let variant = "baseline";
let server;
let browser;

async function sample(origin) {
  const context = await browser.newContext({ ...devices["Pixel 7"], reducedMotion: "reduce", ignoreHTTPSErrors: true, serviceWorkers: "block" });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      if (sessionStorage.getItem("benchmark-pasted")) return;
      function pasteWhenReady() {
        const canvas = document.querySelector('[aria-label="Cards canvas"]');
        if (canvas) {
          const data = new DataTransfer();
          data.setData("text/plain", "Nook startup sample");
          const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
          if (!canvas.dispatchEvent(event)) {
            sessionStorage.setItem("benchmark-pasted", "1");
            requestAnimationFrame(waitForCard);
            return;
          }
        }
        requestAnimationFrame(pasteWhenReady);
      }
      function waitForCard() {
        const card = document.querySelector("[data-note-id]");
        const rect = card?.getBoundingClientRect();
        if (card?.textContent.includes("Nook startup sample") && rect.width && rect.height &&
            rect.left < innerWidth && rect.right > 0 && rect.top < innerHeight && rect.bottom > 0) {
          // Allow the visible card one frame to paint before recording the time.
          requestAnimationFrame(() => performance.mark("first-pasted-card"));
        } else {
          requestAnimationFrame(waitForCard);
        }
      }
      requestAnimationFrame(pasteWhenReady);
    });
    await page.goto(origin, { waitUntil: "commit" });
    await page.waitForFunction(() => performance.getEntriesByName("first-pasted-card").length === 1);
    const observation = await page.evaluate(() => {
      const scripts = performance.getEntriesByType("resource").filter(entry => new URL(entry.name).pathname.endsWith(".js"));
      return {
        firstPasteMs: performance.getEntriesByName("first-pasted-card")[0].startTime,
        firstContentfulPaintMs: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
        scriptBytes: scripts.reduce((sum, script) => sum + script.encodedBodySize, 0),
        scripts: scripts.map(script => new URL(script.name).pathname).sort(),
        http2: scripts.every(script => script.nextHopProtocol === "h2"),
      };
    });
    assert(observation.http2 && observation.scriptBytes > 0 && observation.scripts.length > 0);
    assert.equal(new Set(observation.scripts).size, observation.scripts.length, "A script was fetched twice.");
    // Check persistence outside the timed interval.
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await page.reload();
    await page.locator("[data-note-id]").filter({ hasText: "Nook startup sample" }).waitFor();
    assert.equal(await page.locator("[data-note-id]").count(), 1);
    return observation;
  } finally {
    await context.close();
  }
}

const certificate = await mkdtemp(join(tmpdir(), "nook-benchmark-tls-"));
try {
  const key = join(certificate, "key.pem");
  const cert = join(certificate, "cert.pem");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=localhost", "-days", "1", "-keyout", key, "-out", cert], { stdio: "ignore" });
  server = createSecureServer({ key: await readFile(key), cert: await readFile(cert) });
  server.on("request", (request, response) => {
    if (request.url === "/") {
      response.writeHead(200, { "content-type": "text/html", "content-encoding": "br" }).end(pages[variant]);
      return;
    }
    const file = assets.get(request.url);
    if (file) response.writeHead(200, file.headers).end(file.body);
    else response.writeHead(404).end();
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  browser = process.env.NOOK_BENCH_CDP
    ? await chromium.connectOverCDP(process.env.NOOK_BENCH_CDP)
    : await chromium.launch({ channel: process.env.CI ? undefined : "chrome" });
  const origin = `https://127.0.0.1:${server.address().port}/`;
  const results = { baseline: [], candidate: [] };
  let initialScripts;
  for (let i = 0; i <= pairs; i++) {
    for (const name of i % 2 ? ["candidate", "baseline"] : ["baseline", "candidate"]) {
      variant = name;
      const { scripts, ...timing } = await sample(origin);
      initialScripts ??= scripts;
      assert.deepEqual(scripts, initialScripts, "The builds fetched different scripts.");
      if (i > 0) results[name].push(timing);
    }
  }
  const median = data => {
    const sorted = [...data].sort((a, b) => a - b);
    return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
  };
  const medianPaste = Object.fromEntries(Object.entries(results).map(([name, rows]) => [name, median(rows.map(row => row.firstPasteMs))]));
  console.log(JSON.stringify({
    browser: browser.version(), pairs, warmupPairs: 1, roundTripMs: 150, downloadMbps: 1.6, cpuSlowdown: 4,
    initialScripts: initialScripts.length, medianPaste, improvementMs: medianPaste.baseline - medianPaste.candidate, results,
  }, null, 2));
} finally {
  await browser?.close();
  server?.close();
  await rm(certificate, { recursive: true, force: true });
}
