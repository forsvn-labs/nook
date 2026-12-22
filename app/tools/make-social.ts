/**
 * Draws the link preview picture, public/og-image.jpg, from the real board.
 * Run: bun run build && bun tools/make-social.ts   (needs Google Chrome and ImageMagick)
 */
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { chromium } from "@playwright/test";
import { $ } from "bun";
import { themeBoard } from "../e2e/theme-board";

const THEME = "squishy-toy-box";
const app = join(import.meta.dir, "..");
const root = resolve(app, "dist");
const temp = join(tmpdir(), `nook-social-${process.pid}.png`);

/** Card id on the sample board, then its place: x, y, width, height, tilt. */
const places = {
  image: [548, 30, 300, 282, -4],
  checklist: [884, 40, 262, 232, 4],
  song: [796, 304, 368, 150, -3],
  short: [536, 344, 240, 214, 4],
  color: [1052, 474, 124, 124, 6],
  voice: [784, 472, 252, 128, -2],
} satisfies Record<string, [number, number, number, number, number]>;
const board = themeBoard();
const notes = Object.entries(places).map(([id, [x, y, width, height]], index) => {
  const note = board.notes.find((note) => note.id === id);
  if (!note) throw new Error(`No card "${id}" on the sample board`);
  // The sample note is Vietnamese. Most people who see a shared link read English.
  const title = id === "short" ? "Tép, stop eating sand!" : id === "voice" ? "Snoring" : note.title;
  const color = id === "checklist" ? "blue" : note.color;
  return { ...note, title, color, x, y, width, height, zIndex: index + 1 };
});

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    const file = resolve(root, `.${decodeURIComponent(new URL(request.url).pathname)}`);
    const found = file.startsWith(root + sep) && (await Bun.file(file).exists());
    return new Response(Bun.file(found ? file : join(root, "index.html")));
  },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  await page.addInitScript((theme) => {
    // A note's shape comes from its id. Fixed ids give the same picture on each run.
    let count = 0;
    crypto.randomUUID = () => `00000000-0000-4000-8000-${String(++count).padStart(12, "0")}`;
    localStorage.setItem("nook.theme.asked", "1");
    localStorage.setItem("nook.theme.guest-board", theme);
  }, THEME);
  await page.goto(server.url.href);
  await page
    .getByLabel("Open a Nook file", { exact: true })
    .first()
    .setInputFiles({
      name: "social.nook.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ ...board, notes, board: { name: "social", themeId: THEME } }),
      ),
    });
  await page
    .locator(".canvas-card-shell")
    .nth(notes.length - 1)
    .waitFor();
  await page.evaluate((places) => {
    const style = document.createElement("style");
    style.textContent = `
      body * { visibility: hidden !important; }
      .canvas-grid, .canvas-card-shell, .canvas-card-shell *, .social, .social * { visibility: visible !important; }
      .social { position: fixed; z-index: 9999; left: 72px; top: 0; height: 630px; display: flex;
        flex-direction: column; justify-content: center; color: #352347; }
      .social img { width: 168px; height: 168px; margin: 0 0 10px -10px; }
      .social b { font: 800 132px/0.95 "Baloo 2"; letter-spacing: -0.03em; }
      .social span { font: 700 44px/1.2 "Nunito"; margin-top: 12px; }
    `;
    document.head.append(style);
    // A board gives each card a new id when it opens a file, so find cards by place.
    for (const [x, y, width, height, tilt] of places) {
      const card = [...document.querySelectorAll<HTMLElement>("[data-note-id]")].find((node) => {
        const box = node.getBoundingClientRect();
        return (
          Math.abs(box.x + box.width / 2 - x - width / 2) < 12 &&
          Math.abs(box.y + box.height / 2 - y - height / 2) < 12
        );
      });
      if (!card) throw new Error(`No card at ${x}, ${y}`);
      // The card's own transform holds its place on the board, so tilt what is inside.
      for (const part of card.children)
        if (part instanceof HTMLElement) {
          part.style.rotate = `${tilt}deg`;
          part.style.transformOrigin = "center";
        }
    }
    const words = document.createElement("div");
    words.className = "social";
    words.innerHTML = `<img src="/icon-512.png" alt=""><b>nook</b><span>Room to think.</span>`;
    document.body.append(words);
  }, Object.values(places));
  await page.evaluate(async () => {
    await Promise.all(
      ['800 132px "Baloo 2"', '700 44px "Nunito"'].map((f) => document.fonts.load(f)),
    );
    await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: temp });
  await $`magick ${temp} -filter Lanczos -resize 1200x630! -strip -sampling-factor 4:4:4 -quality 90 ${join(app, "public/og-image.jpg")}`;
} finally {
  rmSync(temp, { force: true });
  await browser.close();
  await server.stop(true);
}
