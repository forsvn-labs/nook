import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import type { BoardPackNote } from "../src/lib/board-pack";
import type { CardFields } from "../src/lib/card-fields";
import AxeBuilder from "@axe-core/playwright";

declare global {
  interface Window {
    releaseEditorFrames?: () => Promise<void>;
    restoreNookStorage?: () => void;
    importReadStarted?: boolean;
    releaseImportRead?: () => void;
    releaseRawRead?: () => void;
  }
}

const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jHVkAAAAASUVORK5CYII=";
const card = (id: string, fields: CardFields = {}) => ({
  id,
  title: `Fixture ${id}`,
  color: "yellow",
  x: 70,
  y: 140,
  width: 240,
  height: 240,
  zIndex: 1,
  createdAt: 1,
  fields,
});
const pack = (notes: BoardPackNote[] = [card("one")]) => ({
  format: "nook.board",
  version: 1,
  exportedAt: "2026-10-22T00:00:00Z",
  board: { name: "Fixture board" },
  viewport: { panX: 0, panY: 0, zoom: 1 },
  groups: [],
  notes,
});
async function openPack<T>(page: Page, value: T) {
  await page
    .getByLabel("Open a Nook file", { exact: true })
    .first()
    .setInputFiles({
      name: "fixture.nook.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(value)),
    });
}
async function downloadPack(page: Page) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "download", exact: true }).click();
  const file = await download;
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString());
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["127.0.0.1", "localhost"].includes(url.hostname) ||
      ["blob:", "data:"].includes(url.protocol)
      ? route.continue()
      : route.abort("blockedbyclient");
  });
});

test("create, edit, close, reload, and export a guest note", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Add note", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Edit note" })).toBeVisible();
  await page.getByRole("textbox", { name: "Note title" }).fill("Ý tưởng — room to think 🐯");
  await page.locator(".tiptap").fill("A local fixture with rich text.");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("group", { name: /Sticky note.*Ý tưởng/ })).toBeVisible();
  const saved = await downloadPack(page);
  expect(saved.notes).toHaveLength(1);
  expect(saved.notes[0].description).toContain("A local fixture");
  expect(errors).toEqual([]);
});

test("saving an ordered list as Markdown keeps every number offline", async ({ page }) => {
  const items = Array.from({ length: 100 }, (_, i) => `step ${i + 1}`);
  const description = `<ol>${items.map((item) => `<li><p>${item}</p></li>`).join("")}</ol>`;
  await page.goto("/");
  await openPack(page, pack([{ ...card("list"), description }]));
  await page.locator("[data-note-id]").dblclick();
  await expect(page.locator(".tiptap ol li")).toHaveCount(items.length);
  await page.context().setOffline(true);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as a markdown file" }).click();
  const file = await download;
  const markdown = await readFile(await file.path(), "utf8");
  expect(markdown).toBe(
    `# Fixture list\n\n${items.map((item, i) => `${i + 1}. ${item}`).join("\n")}`,
  );
});

test("clipboard refusal falls back to a cancellable manual paste dialog", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        read: () => Promise.reject(new DOMException("Denied", "NotAllowedError")),
        readText: () => Promise.reject(new DOMException("Denied", "NotAllowedError")),
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "paste it here" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-note-id]")).toHaveCount(0);
  await page.getByRole("button", { name: "Paste", exact: true }).click();
  await page.getByLabel("Paste your text here").fill("Recovered clipboard words");
  await page.getByRole("button", { name: "Turn this into a card" }).click();
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("bad board files cannot replace identity or poison the existing canvas, and retry works", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await openPack(page, pack());
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  await openPack(page, {
    ...pack(),
    notes: [
      { ...card("attack"), fields: { _id: "stolen", boardId: "other", title: { crash: true } } },
    ],
  });
  await expect(page.getByText("That file isn’t a Nook board.", { exact: true })).toBeVisible();
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath("invalid-file-recovered.png") });
  await openPack(page, pack([card("retry")]));
  await expect(page.locator("[data-note-id]")).toHaveCount(2);
});

test("media and spaces survive import, reload, and export without losing bytes", async ({
  page,
}) => {
  await page.goto("/");
  const value = pack([
    {
      ...card("picture", { kind: "image", mime: "image/png", fileName: "fixture.png" }),
      blob: { mime: "image/png", dataUrl: `data:image/png;base64,${png}` },
    },
  ]);
  const grouped = {
    ...value,
    groups: [
      {
        id: "space",
        title: "Photos",
        x: 25,
        y: 100,
        width: 350,
        height: 330,
        noteIds: ["picture"],
      },
    ],
  };
  await openPack(page, grouped);
  await expect(page.locator("[data-note-id] img").first()).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-note-id] img").first()).toBeVisible();
  const exported = await downloadPack(page);
  expect(exported.notes[0].blob.dataUrl.split(",")[1]).toBe(png);
  expect(exported.groups[0].noteIds).toEqual([exported.notes[0].id]);
});

test("data cards read only the raw tab opened offline and reuse its text", async ({ page }) => {
  await page.addInitScript(() => {
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (this.transaction.db.name === "nook-guest-blobs") performance.mark("original-read");
      return get.call(this, key);
    };
    const create = URL.createObjectURL;
    URL.createObjectURL = (blob) => {
      if (blob instanceof Blob && blob.type === "text/csv") performance.mark("csv-url");
      return create(blob);
    };
    const text = Response.prototype.text;
    const gate = new Promise<void>((resolve) => {
      window.releaseRawRead = resolve;
    });
    Response.prototype.text = async function () {
      if (this.url.startsWith("blob:")) {
        performance.mark("blob-text");
        await gate;
      }
      return text.call(this);
    };
  });
  const reads = () => page.evaluate(() => performance.getEntriesByName("blob-text").length);
  const originals = () =>
    page.evaluate(() => ({
      reads: performance.getEntriesByName("original-read").length,
      urls: performance.getEntriesByName("csv-url").length,
    }));
  const mime = "text/csv";
  const original = "name,value\nHà Nội,42\n";
  const dataUrl = `data:${mime};base64,${Buffer.from(original).toString("base64")}`;
  const csv = {
    ...card("csv", { kind: "data", mime, fileName: "city.csv", textPreview: "name,value" }),
    description: "name,value\nHà",
    blob: { mime, dataUrl },
  };
  await page.goto("/");
  await openPack(page, pack([csv, { ...csv, id: "second", title: "Second", x: 360 }]));
  await expect(page.locator("[data-note-id]")).toHaveCount(2);
  await page.reload();
  const first = page.getByRole("group", { name: /data card, Fixture csv/ });
  const text = first.locator("pre");
  await expect(text).toHaveText("name,value");
  await page.context().setOffline(true);
  const exported = await downloadPack(page);
  expect(exported.notes[0].blob.dataUrl).toBe(dataUrl);
  // Only the board export should have read the two originals.
  expect(await originals()).toEqual({ reads: 2, urls: 0 });
  expect(await reads()).toBe(0);

  const raw = first.getByRole("tab", { name: "raw" });
  await raw.click();
  try {
    await expect.poll(reads).toBe(1);
    expect(await first.getByRole("tabpanel").textContent()).not.toContain(csv.description);
    expect(await text.count()).toBe(0);
  } finally {
    await page.evaluate(() => window.releaseRawRead!());
  }
  await expect(text).toHaveJSProperty("textContent", original);
  await first.getByRole("tab", { name: "preview" }).click();
  await expect(text).toHaveText("name,value");
  await raw.press("Enter");
  await expect(text).toHaveJSProperty("textContent", original);
  expect(await reads()).toBe(1);
  expect(await originals()).toEqual({ reads: 3, urls: 1 });
});

test("data cards show fallback text for missing files and failed blob reads", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const create = URL.createObjectURL;
    URL.createObjectURL = (blob) => {
      const url = create(blob);
      URL.revokeObjectURL(url);
      return url;
    };
  });
  const mime = "application/json";
  const preview = '{"preview":true}';
  const description = '{"description":true}';
  const fields = { kind: "data", mime, textPreview: preview } satisfies CardFields;
  await openPack(
    page,
    pack([
      card("missing", fields),
      {
        ...card("revoked", fields),
        x: 360,
        description,
        blob: { mime, dataUrl: "data:application/json;base64,e30=" },
      },
    ]),
  );
  for (const [name, fallback] of [
    ["missing", preview],
    ["revoked", description],
  ]) {
    const group = page.getByRole("group", { name: new RegExp("data card, Fixture " + name) });
    await group.getByRole("tab", { name: "raw" }).press("Enter");
    await expect(group.locator("pre")).toHaveText(fallback);
  }
});

test("image preview opens from its named button with keyboard and pointer activation", async ({
  page,
}) => {
  await page.goto("/");
  await openPack(
    page,
    pack([
      {
        ...card("picture", { kind: "image", mime: "image/png", fileName: "fixture.png" }),
        blob: { mime: "image/png", dataUrl: `data:image/png;base64,${png}` },
      },
    ]),
  );
  const button = page.getByRole("button", { name: "Open image", exact: true });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await button.dblclick();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("50-card ceiling, delete, and undo preserve the active-card limit", async ({ page }) => {
  await page.goto("/");
  const notes = Array.from({ length: 50 }, (_, i) => ({
    ...card(String(i)),
    x: (i % 5) * 260 + 10,
    y: Math.floor(i / 5) * 260 + 120,
    zIndex: i + 1,
  }));
  await openPack(page, pack(notes));
  await expect(page.locator("[data-note-id]")).toHaveCount(50);
  await page.getByRole("button", { name: "Add note", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.locator("[data-note-id]")).toHaveCount(50);
  await page.keyboard.press("Escape");
  const canvas = page.getByRole("region", { name: "Cards canvas" });
  await canvas.focus();
  await page.keyboard.press("0");
  const first = page.getByRole("group", { name: /Sticky note.*Fixture 0\./ });
  await first.focus();
  await page.keyboard.press("Delete");
  await expect(page.locator("[data-note-id]")).toHaveCount(49);
  await page.getByRole("button", { name: "undo", exact: true }).click();
  await expect(page.locator("[data-note-id]")).toHaveCount(50);
});

test("320px viewport retains usable controls, focus, and editor layout", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  const controls = page.getByRole("button", {
    name: /^(Add note|Paste|New drop space|download|share|open|Zoom in|Zoom out)$/,
  });
  for (const element of await controls.all()) {
    const rect = await element.boundingBox();
    expect(rect).not.toBeNull();
    expect(rect!.x).toBeGreaterThanOrEqual(0);
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(320);
  }
  await page.screenshot({ path: testInfo.outputPath("canvas-320.png") });
  await page.getByRole("button", { name: "Add note", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Edit note" })).toBeVisible();
  await page.getByRole("textbox", { name: "Note title" }).fill("Mobile fixture");
  await page.locator(".tiptap").fill("A mobile draft");
  await page.screenshot({ path: testInfo.outputPath("editor-320.png") });
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter((v) => ["critical", "serious"].includes(v.impact ?? "")),
  ).toEqual([]);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("guest routes are honest about unavailable login and live sharing", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("region", { name: "Cards canvas" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/b/fixture");
  await expect(page.getByText(/share/i).first()).toBeVisible();
  await expect(page.locator("[data-note-id]")).toHaveCount(0);
});

test("storage quota failure rejects the import and retry saves it", async ({ page }) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === "state") throw new DOMException("Storage full", "QuotaExceededError");
      return original.apply(this, args);
    };
    Object.assign(window, {
      restoreNookStorage: () => {
        IDBObjectStore.prototype.put = original;
      },
    });
  });
  await page.goto("/");
  await openPack(page, pack());
  await expect(page.getByText("Storage full", { exact: true }).first()).toBeVisible();
  await expect(page.locator("[data-note-id]")).toHaveCount(0);
  await page.evaluate(() => window.restoreNookStorage?.());
  await openPack(page, pack());
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  expect((await downloadPack(page)).notes).toHaveLength(1);
});

test("canceling native share does not report a failure or download a file", async ({ page }) => {
  let downloads = 0;
  page.on("download", () => {
    downloads++;
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: () => {
        Object.assign(window, { nookShareAttempted: true });
        return Promise.reject(new DOMException("Canceled", "AbortError"));
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "share", exact: true }).click();
  await page.waitForFunction(() => "nookShareAttempted" in window);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  expect(await page.getByText("couldn't share just now", { exact: true }).count()).toBe(0);
  expect(downloads).toBe(0);
});

test("pointer cancellation restores a dragged card instead of committing its position", async ({
  page,
}) => {
  await page.goto("/");
  await openPack(page, pack());
  const shell = page.locator("[data-note-id]");
  const before = await shell.evaluate((element) => element.style.transform);
  const face = page.locator(".sticky-note");
  const rect = await face.boundingBox();
  expect(rect).not.toBeNull();
  const x = rect!.x + rect!.width / 2;
  const y = rect!.y + rect!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 65, y + 50, { steps: 4 });
  await expect(shell).not.toHaveCSS("transform", "matrix(1, 0, 0, 1, 70, 140)");
  await page.evaluate(
    ({ x, y }) =>
      window.dispatchEvent(
        new PointerEvent("pointercancel", { pointerId: 1, clientX: x, clientY: y }),
      ),
    { x: x + 65, y: y + 50 },
  );
  await page.mouse.up();
  await expect.poll(() => shell.evaluate((element) => element.style.transform)).toBe(before);
  const exported = await downloadPack(page);
  expect(exported.notes[0].x).toBe(70);
  expect(exported.notes[0].y).toBe(140);
});

test("renaming a note keeps unchanged rich preview nodes and updates a repeated title", async ({
  page,
}) => {
  await page.goto("/");
  const description = "<p><strong>River</strong></p><p>Walk along the bank</p>";
  await openPack(page, pack([{ ...card("draft"), description }]));
  const cardTitle = page.locator(".sticky-note h3");
  const first = page.locator(".note-rich strong");
  await page.locator("[data-note-id]").dblclick();
  const title = page.getByRole("textbox", { name: "Note title" });
  await title.selectText();
  const original = await first.elementHandle();
  await title.press("x");
  await expect(cardTitle).toHaveText("x");
  expect(await original.evaluate((node) => node.isConnected)).toBe(true);

  await title.fill("River");
  await expect(first).toHaveCount(0);
  await title.fill("River walk");
  await expect(first).toHaveText("River");
});

test("reloading an open editor preserves a draft before the three-second autosave", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add note", exact: true }).click();
  await page.getByRole("textbox", { name: "Note title" }).fill("Draft before tab exit");
  await page.locator(".tiptap").fill("Do not lose these last words");
  await page.reload();
  await expect(
    page.getByRole("group", { name: /Sticky note.*Draft before tab exit/ }),
  ).toBeVisible();
  await expect(page.getByText("Do not lose these last words", { exact: true })).toBeVisible();
});

test("HTML files cannot gain an active preview by using a PDF filename or MIME label", async ({
  page,
}) => {
  await page.goto("/");
  const html =
    '<!doctype html><p>Fixture document</p><script>parent.document.documentElement.dataset.nookPreviewProbe="executed"</script>';
  const dataUrl = `data:text/html;base64,${Buffer.from(html).toString("base64")}`;
  await openPack(
    page,
    pack(
      ["text/html", "application/pdf"].map((mime, index) => ({
        ...card(`document-${index}`, { kind: "document", mime, fileName: "fixture.pdf" }),
        blob: { mime, dataUrl },
      })),
    ),
  );
  await expect(page.locator("[data-note-id]")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "preview", exact: true })).toHaveCount(0);
  expect(await page.locator("html").getAttribute("data-nook-preview-probe")).toBeNull();
  const exported = await downloadPack(page);
  expect(exported.notes.every((note: BoardPackNote) => note.fields.mime === "text/html")).toBe(
    true,
  );
});

test("PDF media keeps its preview and portable bytes after MIME validation", async ({ page }) => {
  await page.goto("/");
  const pdf =
    "%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
  const encoded = Buffer.from(pdf).toString("base64");
  await openPack(
    page,
    pack([
      {
        ...card("pdf", { kind: "document", mime: "application/pdf", fileName: "fixture.pdf" }),
        blob: { mime: "application/pdf", dataUrl: `data:application/pdf;base64,${encoded}` },
      },
    ]),
  );
  const exported = await downloadPack(page);
  expect(exported.notes[0].blob.dataUrl.split(",")[1]).toBe(encoded);
  await page.getByRole("button", { name: "preview", exact: true }).dblclick();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").locator("iframe")).toBeVisible();
});

test("legacy guest blobs cannot use stale PDF metadata to enable active HTML previews", async ({
  page,
}) => {
  await page.goto("/home");
  await page.evaluate(async () => {
    const id = "legacy-fixture";
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("nook-guest-blobs", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("blobs");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("blobs", "readwrite");
      tx.objectStore("blobs").put(
        new Blob(
          [
            '<p>Legacy fixture</p><script>parent.document.documentElement.dataset.nookPreviewProbe="executed"</script>',
          ],
          { type: "text/html" },
        ),
        id,
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    localStorage.setItem(
      "nook_guest_notes",
      JSON.stringify([
        {
          _id: id,
          _creationTime: 1,
          userId: "guest",
          boardId: "guest-board",
          title: "Legacy fixture",
          color: "yellow",
          x: 70,
          y: 140,
          width: 240,
          height: 240,
          zIndex: 1,
          trashed: false,
          kind: "document",
          mime: "application/pdf",
          fileName: "fixture.pdf",
        },
      ]),
    );
  });
  await page.goto("/");
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  const exported = await downloadPack(page);
  expect(exported.notes[0].blob.mime).toBe("text/html");
  expect(await page.getByRole("button", { name: "preview", exact: true }).count()).toBe(0);
});

test("slow import uses current capacity and reports the actual number added", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const original = File.prototype.text;
    const barrier = new Promise<void>((resolve) => {
      window.releaseImportRead = resolve;
    });
    File.prototype.text = async function () {
      window.importReadStarted = true;
      await barrier;
      File.prototype.text = original;
      return original.call(this);
    };
  });
  await openPack(page, pack(Array.from({ length: 50 }, (_, i) => card(`slow-${i}`))));
  await page.waitForFunction(() => window.importReadStarted);
  // Use the real creation path: synthetic clipboard contents differ by engine.
  // Prove the competing card committed while the file read is still blocked.
  await page.getByRole("button", { name: "Add note", exact: true }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  const before = await downloadPack(page);
  expect(before.notes).toHaveLength(1);
  expect(before.notes[0].title).toBe("New note");
  await page.evaluate(() => window.releaseImportRead!());
  await expect(page.locator("[data-note-id]")).toHaveCount(50);
  await expect(
    page.getByText("opened 49 cards · 1 skipped at the limit", { exact: true }),
  ).toBeVisible();
  const saved = await downloadPack(page);
  expect(saved.notes.find((note: BoardPackNote) => note.id === before.notes[0].id)).toEqual(
    before.notes[0],
  );
});

test("title entry between editor focus frames stays out of the body", async ({ page }) => {
  await page.goto("/");
  await openPack(page, pack());
  const note = page.locator(".note-shell").first();
  await note.waitFor({ state: "attached" });
  await page.evaluate(() => {
    const frame = window.requestAnimationFrame;
    const pending: FrameRequestCallback[] = [];
    window.requestAnimationFrame = (callback) => -pending.push(callback);
    window.releaseEditorFrames = async () => {
      // Run the modal's autofocus. The user selects the title before any
      // follow-up frame scheduled by the rich text editor.
      window.requestAnimationFrame = frame;
      for (const callback of pending) callback(performance.now());
      const title = document.querySelector<HTMLInputElement>('[aria-label="Note title"]')!;
      title.focus();
      title.select();
      await new Promise<void>((resolve) => frame(() => resolve()));
    };
  });
  await note.press("Enter");
  await page.locator(".tiptap").waitFor({ state: "attached" });
  await page.evaluate(() => window.releaseEditorFrames!());
  await page.keyboard.insertText("Đôi 13 1");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const [saved] = (await downloadPack(page)).notes;
  expect(saved.title).toBe("Đôi 13 1");
  expect(saved.description ?? "").not.toContain("Đôi 13 1");
});

test("slow import rapid title entry survives autofocus, export, and reload", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const original = File.prototype.text;
    const barrier = new Promise<void>((resolve) => {
      window.releaseImportRead = resolve;
    });
    File.prototype.text = async function () {
      window.importReadStarted = true;
      await barrier;
      File.prototype.text = original;
      return original.call(this);
    };
    // Hold opening-frame work until the user has focused the title. This is the
    // precise ordering previously seen between WebKit fill's focus and insert.
    document.addEventListener(
      "click",
      function arm(event) {
        if (
          !(event.target instanceof Element) ||
          event.target.closest("button")?.getAttribute("aria-label") !== "Add note"
        )
          return;
        document.removeEventListener("click", arm, true);
        const originalFrame = window.requestAnimationFrame;
        const frames: FrameRequestCallback[] = [];
        window.requestAnimationFrame = (callback) => {
          frames.push(callback);
          return -frames.length;
        };
        window.releaseEditorFrames = async () => {
          window.requestAnimationFrame = originalFrame;
          for (const callback of frames) callback(performance.now());
          await new Promise<void>((resolve) => originalFrame(() => resolve()));
        };
      },
      true,
    );
  });
  await openPack(page, pack(Array.from({ length: 50 }, (_, i) => card(`rename-${i}`))));
  await page.waitForFunction(() => window.importReadStarted);
  await page.getByRole("button", { name: "Add note", exact: true }).click();
  const title = page.getByRole("textbox", { name: "Note title" });
  await title.focus();
  await title.evaluate((input) => {
    if (input instanceof HTMLInputElement) input.select();
  });
  await page.evaluate(() => window.releaseEditorFrames!());
  await expect(title).toBeFocused();
  await page.keyboard.insertText("Concurrent card");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const before = await downloadPack(page);
  expect(before.notes).toHaveLength(1);
  expect(before.notes[0].title).toBe("Concurrent card");
  expect(before.notes[0].description ?? "").not.toContain("Concurrent card");
  await page.evaluate(() => window.releaseImportRead!());
  await expect(page.locator("[data-note-id]")).toHaveCount(50);
  await expect(
    page.getByText("opened 49 cards · 1 skipped at the limit", { exact: true }),
  ).toBeVisible();
  expect(
    (await downloadPack(page)).notes.find((note: BoardPackNote) => note.id === before.notes[0].id),
  ).toEqual(before.notes[0]);
  await page.reload();
  await expect(page.locator("[data-note-id]")).toHaveCount(50);
  expect(
    (await downloadPack(page)).notes.find((note: BoardPackNote) => note.id === before.notes[0].id),
  ).toEqual(before.notes[0]);
});

test("overlapping imports do not duplicate cards", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const original = File.prototype.text;
    const barrier = new Promise<void>((resolve) => {
      window.releaseImportRead = resolve;
    });
    File.prototype.text = async function () {
      const raw = await original.call(this);
      window.importReadStarted = true;
      await barrier;
      File.prototype.text = original;
      return raw;
    };
  });
  await openPack(page, pack());
  await page.waitForFunction(() => window.importReadStarted);
  await openPack(page, pack());
  await expect(page.locator("[data-note-id]")).toHaveCount(0);
  await page.evaluate(() => window.releaseImportRead!());
  await expect(page.getByText("opened 1 cards", { exact: true })).toBeVisible();
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  await page.reload();
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
});

test("media import rollback leaves no partial bytes and can be retried", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    let count = 0;
    IDBObjectStore.prototype.put = function (...args) {
      if (++count === 2) {
        IDBObjectStore.prototype.put = put;
        throw new DOMException("Fixture quota failure", "QuotaExceededError");
      }
      return put.apply(this, args);
    };
  });
  const fixture = pack(
    [0, 1].map((i) => ({
      ...card(`media-${i}`, { kind: "image", mime: "image/png" }),
      blob: { mime: "image/png", dataUrl: `data:image/png;base64,${png}` },
    })),
  );
  await openPack(page, fixture);
  await expect(page.getByText("Fixture quota failure", { exact: true })).toBeVisible();
  await expect(page.locator("[data-note-id]")).toHaveCount(0);
  const ids = await page.evaluate(async () => {
    return new Promise<IDBValidKey[]>((resolve, reject) => {
      const open = indexedDB.open("nook-guest-blobs", 1);
      open.onsuccess = () => {
        const db = open.result;
        const request = db.transaction("blobs").objectStore("blobs").getAllKeys();
        request.onsuccess = () => {
          resolve(request.result);
          db.close();
        };
        request.onerror = () => reject(request.error);
      };
    });
  });
  expect(ids).toEqual([]);
  await openPack(page, fixture);
  await expect(page.locator("[data-note-id]")).toHaveCount(2);
  await page.reload();
  await expect(page.locator("[data-note-id]")).toHaveCount(2);
  const saved = await downloadPack(page);
  expect(
    saved.notes.every(
      (note: BoardPackNote) => note.blob?.dataUrl === `data:image/png;base64,${png}`,
    ),
  ).toBe(true);
});

test("leaving the canvas cancels a slow import before it creates cards", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const original = File.prototype.text;
    const barrier = new Promise<void>((resolve) => {
      window.releaseImportRead = resolve;
    });
    File.prototype.text = async function () {
      const raw = await original.call(this);
      window.importReadStarted = true;
      await barrier;
      File.prototype.text = original;
      return raw;
    };
  });
  await openPack(page, pack());
  await page.waitForFunction(() => window.importReadStarted);
  await page.evaluate(() => {
    history.pushState({}, "", "/terms");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByRole("heading", { name: "Terms of Service" })).toBeVisible();
  // Release only after unmount. Drain the read continuation before navigating.
  await page.evaluate(async () => {
    window.releaseImportRead!();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });
  await page.goto("/");
  await expect(page.locator("[data-note-id]")).toHaveCount(0);
});

test("missing original media prevents a misleading successful board download", async ({ page }) => {
  await page.goto("/");
  await openPack(page, pack([card("missing", { kind: "image", mime: "image/png" })]));
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  const downloads: string[] = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));
  await page.getByRole("button", { name: "download", exact: true }).click();
  await expect(
    page.getByText("Original media is missing. This board cannot be exported safely.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(downloads).toEqual([]);
});

const campaignTable = [
  "| Stage | Audience | Accounts |",
  "| --- | --- | --- |",
  "| **Trial** | Tried the editor | 40 |",
  "| Active | Created a board | 28 |",
].join("\n");
const flow = 'flowchart LR\n  A["Website<br/>visitors"] --> B["Trial"]\n  B --> C["Active"]';
const diagram = "```mermaid\n" + flow + "\n```";

async function pasteMarkdown(page: Page, text: string) {
  await page.evaluate((value) => {
    // Firefox creates its own transfer for synthetic paste events.
    const event = new ClipboardEvent("paste", {
      clipboardData: new DataTransfer(),
      bubbles: true,
      cancelable: true,
    });
    event.clipboardData!.setData("text/plain", value);
    document.activeElement!.dispatchEvent(event);
  }, text);
}

test("Markdown pasted on the board survives cell edits, reload and export", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add note", exact: true }).waitFor();
  await pasteMarkdown(page, "## Signups\n\n" + campaignTable + "\n\n" + diagram);
  const card = page.locator("[data-note-id]");
  await expect(card.locator("td strong")).toHaveText("Trial");
  await expect(card.locator('img[alt="Mermaid diagram"]')).toBeVisible();
  await card.dblclick();
  const editor = page.locator(".tiptap");
  await expect(editor.locator('img[alt="Mermaid diagram"]')).toBeVisible();
  await editor.locator("td").last().click();
  await page.keyboard.press("End");
  await page.keyboard.type("0");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(card.locator("td").last()).toHaveText("280");
  await card.dblclick();
  await expect(editor.locator('img[alt="Mermaid diagram"]')).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as a markdown file" }).click();
  const markdown = await readFile(await (await download).path(), "utf8");
  expect(markdown).toContain(campaignTable.replace("28", "280"));
  expect(markdown).toContain(diagram);
});

test("editor paste renders Markdown and leaves a broken diagram editable", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add note", exact: true }).click();
  const editor = page.locator(".tiptap");
  await editor.click();
  await pasteMarkdown(page, campaignTable + "\n\n```mermaid\ninvalid diagram\n```");
  await expect(editor.locator("th")).toHaveCount(3);
  await expect(editor.locator("pre code")).toBeVisible();
  await expect(editor.locator("pre code")).toHaveText("invalid diagram");
  await expect(editor.locator("img")).toHaveCount(0);
});

test("old note with split Mermaid lines opens and redraws after a source edit", async ({
  page,
}) => {
  const description =
    "<p>| Stage | Accounts |<br>| --- | --- |<br>| Trial | 40 |</p>" +
    "<pre><code>mermaid</code></pre><p></p><p><code>flowchart LR</code></p>" +
    '<p><code>  A["First"] -- "People:&lt;br/&gt;signups" --&gt; B["Second"]</code></p>';
  await page.goto("/");
  await openPack(page, pack([{ ...card("old"), description }]));
  const preview = page.locator("[data-note-id]");
  await expect(preview.locator("td").last()).toHaveText("40");
  await expect(preview.locator(".note-diagram")).toBeVisible();
  await preview.dblclick();
  const editor = page.locator(".tiptap");
  await expect(editor.locator(".note-diagram")).toBeVisible();
  await editor.getByRole("button", { name: "Show source" }).click();
  const source = editor.locator("pre code");
  await expect(source).toBeVisible();
  await source.click();
  await source.evaluate((code) => window.getSelection()!.collapse(code, code.childNodes.length));
  await page.keyboard.type(" --> C[Finish]");
  await expect(editor.locator(".note-diagram")).toHaveAttribute("src", /Finish/);
  await editor.getByRole("button", { name: "Hide source" }).click();
  await expect(source).toBeHidden();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(preview.locator(".note-diagram")).toHaveAttribute("src", /Finish/);
});

test("wide Mermaid labels stay readable on small screens", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add note", exact: true }).click();
  const editor = page.locator(".tiptap");
  await editor.click();
  await pasteMarkdown(
    page,
    flow.replace(
      'C["Active"]',
      'C["Active"] --> D["Weekly email summary"] --> E["Open saved boards"]',
    ),
  );
  const image = editor.locator(".note-diagram");
  await expect(image).toBeVisible();
  expect(await image.evaluate((img) => img.clientWidth)).toBeGreaterThan(600);
  expect(await editor.evaluate((area) => area.scrollWidth <= area.clientWidth)).toBe(true);
});

test("Markdown prose and code keep their formatting on the card after reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add note", exact: true }).waitFor();
  await pasteMarkdown(page, "## Example\n\n**Total** for today\n\n```js\nconst total = 40;\n```");
  const note = page.locator("[data-note-id]");
  await expect(note).toBeVisible();
  await expect(note.locator("strong")).toHaveText("Total");
  await page.reload();
  await expect(note.locator("strong")).toHaveText("Total");
  await expect(note.locator("pre code")).toHaveText("const total = 40;");
});

test("JavaScript template literals keep their exact bytes after reload and board export", async ({
  page,
}) => {
  const source = "// Run `npm i` first\nconst name = 'nook'\nconsole.log(`  hello  `)";
  await page.goto("/");
  await page.getByRole("button", { name: "Add note", exact: true }).waitFor();
  await pasteMarkdown(page, source);
  const card = page.locator("[data-note-id]");
  await expect(card).toBeVisible();
  await page.reload();
  await expect(card.locator("pre")).toHaveJSProperty("textContent", source);
  const [saved] = (await downloadPack(page)).notes;
  expect(saved.fields.kind).toBe("data");
  expect(saved.blob.dataUrl).toBe(
    "data:text/plain;base64," + Buffer.from(source).toString("base64"),
  );
});
