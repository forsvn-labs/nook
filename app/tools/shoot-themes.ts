// Screenshot every board theme with two boards: one of each card type, and
// text notes only. Usage from app/, after `bun run build`:
//   bun tools/shoot-themes.ts <out-dir> [theme-id,theme-id]
import { chromium } from "@playwright/test";
import { mkdirSync, readdirSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { themeBoard } from "../e2e/theme-board";
import { NOTE_COLORS } from "../src/lib/constants";

const [out = "test-results/themes", only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const ids =
  only?.split(",") ??
  readdirSync("src/themes", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
const root = resolve("dist");
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    const file = resolve(root, `.${decodeURIComponent(new URL(request.url).pathname)}`);
    const found = file.startsWith(root + sep) && (await Bun.file(file).exists());
    return new Response(Bun.file(found ? file : join(root, "index.html")));
  },
});

const rich =
  "<h2>Before Friday</h2><p>Take the <strong>6:10 train</strong> and sit on the left. <em>Ask bà about the pier.</em></p><ul><li><p>Blue blanket</p></li><li><p>Two extra rolls</p></li></ul>";
const bodies = [
  rich,
  "<p>Meet Vy at <strong>pier 6</strong> before the tide comes in. Bring two extra rolls.</p><blockquote><p>One for the gull.</p></blockquote>",
  "",
  "<ol><li><p>Fix the welcome flow</p></li><li><p>Rewrite pricing</p></li><li><p>Call Mum about <code>v2</code></p></li></ol>",
  "<p>Mây ơi, đi chơi nhé!</p>",
  "<p>[x] Domain</p><p>[ ] Copy</p><p>[ ] Send it</p>",
];
const titles = [
  "Trip notes",
  "Growth",
  "Buy sardines",
  "Launch plan",
  "Quick thought",
  "Ship list",
];
const base = themeBoard();
const notes = Array.from({ length: 16 }, (_, i) => {
  const [width, height] =
    i === 12 ? [160, 120] : i === 13 ? [420, 150] : i === 14 ? [150, 210] : [225, 200];
  return {
    id: `n${i}`,
    title: titles[i % titles.length],
    description: bodies[i % bodies.length],
    x: 50 + (i % 5) * 275 + (i > 13 ? 190 : 0),
    y: 110 + Math.floor(i / 5) * 235,
    width,
    height,
    color: NOTE_COLORS[i % NOTE_COLORS.length].name,
    zIndex: i + 1,
    createdAt: 1,
    fields: {},
  };
});
const boards = { mix: base, notes: { ...base, notes } };
const jobs = Object.keys(boards).flatMap((name) => ids.map((id) => [name, id] as const));
const browser = await chromium.launch({ channel: "chrome" });

async function shoot(name: string, id: string) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript((theme) => {
    localStorage.setItem("nook.theme.asked", "1");
    localStorage.setItem("nook.theme.guest-board", theme);
  }, id);
  await page.goto(server.url.href);
  await page
    .getByLabel("Open a Nook file", { exact: true })
    .first()
    .setInputFiles({
      name: "a.nook.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          ...boards[name === "mix" ? "mix" : "notes"],
          board: { name, themeId: id },
        }),
      ),
    });
  await page.locator(".canvas-card-shell").nth(13).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  const shot = (suffix: string) =>
    page.screenshot({ path: join(out, `${name}-${id}${suffix}.png`) });
  await shot("");
  if (name === "notes") {
    await page.locator(".note-shell").first().press("Space");
    await page.locator(".note-shell").nth(1).hover();
    await shot("-selected");
    await page.locator(".note-shell").first().press("Enter");
    await page.locator(".tiptap").waitFor();
    await page.waitForTimeout(400);
    await shot("-editor");
  }
  await page.close();
}
try {
  await Promise.all(
    Array.from({ length: Math.min(4, jobs.length) }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) await shoot(...job);
    }),
  );
} finally {
  await browser.close();
  await server.stop(true);
}
