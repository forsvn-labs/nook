/**
 * Draws every site and app icon from the "App icon" on the approved Brand frames.
 * Run: bun tools/make-icons.ts   (needs Google Chrome and ImageMagick)
 *
 * Each theme gets icon-<id>.png, which the tab shows while that theme is open.
 * The Squishy Toy Box tangerine, the default theme, is also the site's own icon.
 */
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { $ } from "bun";

const SITE = "squishy-toy-box";
const SIZE = 1024;
const app = join(import.meta.dir, "..");
const frames = join(app, "../design/directions");
const out = join(app, "public");
const temp = mkdtempSync(join(tmpdir(), "nook-icons-"));
const browser = await chromium.launch({ channel: "chrome" });

/**
 * tile: the icon as drawn, with round corners.
 * full: square to the edge, for systems that cut their own corners.
 * mark: the face alone, because a white tile disappears in a white tab.
 */
type Cut = "tile" | "full" | "mark";

async function draw(folder: string, cut: Cut, file: string) {
  const frame = readdirSync(join(frames, folder)).find((name) => /^brand\.html$/i.test(name));
  if (!frame) throw new Error(`No Brand frame in ${folder}`);
  const url = Bun.pathToFileURL(join(frames, folder, frame)).href;
  const probe = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // Leaves only the app icon on the page, upright.
  const isolate = (cut: Cut) => {
    const tile = [...document.querySelectorAll<HTMLElement>("div")].find((node) => {
      const style = getComputedStyle(node);
      const radius = style.borderRadius.endsWith("px") ? parseFloat(style.borderRadius) : 0;
      return (
        node.offsetWidth === node.offsetHeight &&
        node.offsetWidth > 110 &&
        node.offsetWidth < 260 &&
        radius >= 26 &&
        radius <= 60
      );
    });
    if (!tile) throw new Error("No app icon on this frame");
    document.documentElement.style.background = "transparent";
    document.body.style.cssText += ";background:transparent!important";
    const style = document.createElement("style");
    style.textContent = `
      body { visibility: hidden !important; }
      [data-icon] { visibility: visible !important; }
      [data-up] { transform: none !important; rotate: none !important; filter: none !important; overflow: visible !important; }
    `;
    document.head.append(style);
    tile.dataset.icon = "";
    for (let node: HTMLElement | null = tile; node; node = node.parentElement) node.dataset.up = "";
    // The tile keeps its inner shine. Its drop shadow belongs to the frame.
    const shadows = getComputedStyle(tile).boxShadow.split(/,(?![^(]*\))/);
    tile.style.boxShadow =
      cut !== "tile" ? "none" : shadows.filter((s) => s.includes("inset")).join(",") || "none";
    if (cut === "mark") {
      tile.style.background = "none";
      tile.style.borderColor = "transparent";
    }
    if (cut === "full") {
      tile.style.borderRadius = "0";
      tile.style.borderColor = "transparent";
      tile.style.backgroundClip = "border-box";
    }
    const { x, y, width, height } = tile.getBoundingClientRect();
    return { x, y, width, height };
  };
  await probe.route(/^https?:/, (route) => route.abort());
  await probe.goto(url);
  const { width } = await probe.evaluate(isolate, cut);
  await probe.close();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: SIZE / width,
  });
  // The frames ask for web fonts. The icons have no text, so do not wait for them.
  await page.route(/^https?:/, (route) => route.abort());
  await page.goto(url);
  const clip = await page.evaluate(isolate, cut);
  await page.screenshot({ path: file, clip, omitBackground: true });
  await page.close();
}

const resize = (from: string, size: number, to: string) =>
  $`magick ${from} -filter Lanczos -resize ${size}x${size}! -strip -define png:compression-level=9 ${to}`;

try {
  const folders = readdirSync(frames).filter((name) => /^\d\d-/.test(name));
  await Promise.all(
    folders.map(async (folder) => {
      const id = folder.slice(3);
      const tile = join(temp, `${id}.png`);
      await draw(folder, "tile", tile);
      if (id !== SITE) return resize(tile, 96, join(out, `icon-${id}.png`));
      const art = join(temp, "art.png");
      const mark = join(temp, "mark.png");
      await draw(folder, "mark", art);
      await $`magick ${art} -trim +repage -background none -gravity center -extent ${"%[fx:max(w,h)]x%[fx:max(w,h)]"} ${mark}`;
      await resize(mark, 192, join(out, `icon-${id}.png`));
      const full = join(temp, "full.png");
      await draw(folder, "full", full);
      const favicons = [16, 32, 48].map((size) => join(out, `favicon-${size}x${size}.png`));
      await Promise.all([
        resize(mark, 16, favicons[0]!),
        resize(mark, 32, favicons[1]!),
        resize(mark, 48, favicons[2]!),
        resize(tile, 192, join(out, "icon-192.png")),
        resize(tile, 512, join(out, "icon-512.png")),
        resize(tile, 128, join(app, "../favicon.png")),
        resize(full, 180, join(out, "apple-touch-icon.png")),
        resize(full, 192, join(out, "icon-192-maskable.png")),
        resize(full, 512, join(out, "icon-512-maskable.png")),
      ]);
      await $`magick ${favicons} ${join(out, "favicon.ico")}`;
    }),
  );
} finally {
  await browser.close();
  rmSync(temp, { recursive: true, force: true });
}
