import { chromium, type Page } from "@playwright/test";
import { resolve, sep } from "node:path";
import type { NoteData } from "../src/lib/note-context";

export const attached = { state: "attached", timeout: 2500 } as const;
export const ready = async (page: Page) => {
  await page.waitForSelector("html[data-theme] .canvas-grid", attached);
};

// Queue a readonly transaction behind guest writes. Never flush the app's store.
export function committed(page: Page) {
  return page.evaluate(
    () =>
      new Promise<NoteData[]>((resolve, reject) => {
        const open = indexedDB.open("nook-guest-state", 1);
        open.onupgradeneeded = () => open.transaction!.abort();
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("state", "readonly");
          const read = tx.objectStore("state").get("notes");
          // Tear stores prior snapshots as JSON. Compare the same wire shape
          // on both sides: missing optional keys differ from empty strings.
          tx.oncomplete = () =>
            read.result
              ? resolve(JSON.parse(JSON.stringify(read.result.notes)))
              : reject(new Error("Guest state missing"));
          tx.onabort = () => reject(tx.error);
          db.close();
        };
      }),
  );
}
// Use a Tear local host so each tab has a native clock and BroadcastChannel.
// The virtual Chromium host holds the second tab's editor timers during act.
const root = resolve(import.meta.dir, "../dist");
export async function open() {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      const pathname = decodeURIComponent(new URL(req.url).pathname);
      const file = resolve(root, pathname === "/" ? "index.html" : `.${pathname}`);
      if (!file.startsWith(root + sep)) return new Response(null, { status: 403 });
      return new Response(Bun.file(file));
    },
  });
  const browser = await chromium.launch().catch((error) => {
    server.stop(true);
    throw error;
  });
  const close = async () => {
    try {
      await browser.close();
    } finally {
      await server.stop(true);
    }
  };
  try {
    const context = await browser.newContext({
      viewport: { width: 800, height: 600 },
      storageState: {
        cookies: [],
        origins: [
          { origin: server.url.origin, localStorage: [{ name: "nook.theme.asked", value: "1" }] },
        ],
      },
    });
    const page = await context.newPage();
    page.context().setDefaultTimeout(2500);
    await page.goto(server.url.href);
    await ready(page);
    return { page, close };
  } catch (error) {
    await close();
    throw error;
  }
}
export type App = Awaited<ReturnType<typeof open>>;
