import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import type { CardFields } from "../src/lib/card-fields";

const data = {
  _id: "data",
  kind: "data",
  textPreview: "a,b",
  mime: "text/csv",
  fileName: "rows.csv",
} as const;
const stored = {
  _id: "stored",
  kind: "link",
  storageId: "file",
  href: "https://example.org/file",
} as const;

async function openBoard(
  page: Page,
  cards: (CardFields & { _id: string; description?: string })[],
) {
  await page.addInitScript((cards) => {
    localStorage.setItem(
      "nook_guest_notes",
      JSON.stringify(
        cards.map((card, index) => ({
          ...card,
          _creationTime: 1,
          userId: "guest",
          boardId: "guest-board",
          title: card._id,
          color: "yellow",
          x: 60,
          y: 160 + index * 280,
          width: 220,
          height: 220,
          zIndex: index + 1,
          trashed: false,
        })),
      ),
    );

    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (this.name === "blobs") performance.mark("blob:" + key);
      return get.call(this, key);
    };
  }, cards);
  await page.goto("/");
  // Wait for a real read in the same mount batch before checking for absent reads.
  await page.waitForFunction(() => performance.getEntriesByName("blob:stored").length > 0);
  const reads = await page.evaluate(() =>
    performance
      .getEntriesByType("mark")
      .map((entry) => entry.name)
      .filter((name) => name.startsWith("blob:")),
  );
  expect(reads).toEqual(["blob:stored"]);
}

async function actions(page: Page, isMobile: boolean, id: string) {
  const card = page.locator(`[data-note-id="${id}"]`);
  const save = isMobile
    ? page.getByRole("button", { name: "Save selected cards" })
    : card.getByRole("button", { name: "Save card as a file" });
  if (isMobile) {
    // A tap opens the card. Hold until the selection toolbar appears.
    const touch = await page.context().newCDPSession(page);
    await expect(card).toBeInViewport();
    const { x, y, width, height } = (await card.boundingBox())!;
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
    });
    await expect(save).toBeVisible();
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await touch.detach();
  } else {
    await card.hover();
  }
  return {
    copy: () =>
      isMobile
        ? page.getByRole("button", { name: "Copy selected cards" }).tap()
        : card.getByRole("button", { name: "Copy card" }).click(),
    save: async () => {
      const [file] = await Promise.all([
        page.waitForEvent("download"),
        isMobile ? save.tap() : save.click(),
      ]);
      if (isMobile) await page.getByRole("button", { name: "Deselect all" }).tap();
      return readFile(await file.path(), "utf8");
    },
  };
}

test("notes and links without stored files skip startup media reads and save as Markdown", async ({
  page,
  isMobile,
}) => {
  await openBoard(page, [
    { _id: "note", kind: "note", description: "<p>Text</p>" },
    { _id: "link", kind: "link", href: "https://example.org/" },
    { _id: "legacy" },
    data,
    stored,
  ]);
  for (const [id, text] of [
    ["note", "# note\n\nText"],
    ["link", "[link](https://example.org/)"],
  ]) {
    const card = await actions(page, isMobile, id);
    expect(await card.save()).toBe(text);
  }
});

test("guest CSV actions read the original on demand and reuse Raw offline", async ({
  page,
  isMobile,
}) => {
  const csv = "a,b\nHà Nội,42\n";
  const attachment = "Original stored attachment";
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/favicon.ico");
  await page.evaluate(
    ({ csv, attachment }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("nook-guest-blobs", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("blobs");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("blobs", "readwrite");
          const files = tx.objectStore("blobs");
          files.put(new Blob([attachment], { type: "text/plain" }), "stored");
          files.put(
            {
              format: "nook.media.bytes.v1",
              bytes: new TextEncoder().encode(csv).buffer,
              mime: "text/csv",
            },
            "data",
          );
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error);
          db.close();
        };
      }),
    { csv, attachment },
  );
  await openBoard(page, [data, stored]);
  await page.context().setOffline(true);
  const link = await actions(page, isMobile, "stored");
  expect(await link.save()).toBe(attachment);

  const reads = () => page.evaluate(() => performance.getEntriesByName("blob:data").length);
  const card = await actions(page, isMobile, "data");
  expect(await reads()).toBe(0);
  // Chromium rejects text/csv. Observe the original offered to the native clipboard
  // and verify that the text fallback actually reaches it.
  await page.evaluate(() => {
    const write = navigator.clipboard.write.bind(navigator.clipboard);
    navigator.clipboard.write = (items) => {
      void items[0].getType("text/csv").then(async (file) => {
        performance.mark("copied:" + (await file.text()));
      });
      return write(items);
    };
  });
  await card.copy();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(data.textPreview);
  await page.waitForFunction(
    (text) => performance.getEntriesByName("copied:" + text).length === 1,
    csv,
  );
  expect(await reads()).toBe(1);
  expect(await card.save()).toBe(csv);
  expect(await reads()).toBe(2);

  const body = page.locator('[data-note-id="data"]');
  for (const tab of ["raw", "preview", "raw"]) {
    const button = body.getByRole("tab", { name: tab });
    if (isMobile) await button.tap();
    else await button.click();
    await expect(body.locator("pre")).toHaveJSProperty(
      "textContent",
      tab === "raw" ? csv : data.textPreview,
    );
    expect(await reads()).toBe(3);
  }
});
