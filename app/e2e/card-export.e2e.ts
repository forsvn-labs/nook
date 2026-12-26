import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("notes and links without stored files skip startup media reads and save as Markdown", async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(() => {
    const cards = [
      { _id: "note", kind: "note", description: "<p>Text</p>" },
      { _id: "link", kind: "link", href: "https://example.org/" },
      { _id: "legacy" },
      { _id: "data", kind: "data", textPreview: "a,b" },
      { _id: "stored", kind: "link", storageId: "file", href: "https://example.org/file" },
    ];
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
  });
  await page.goto("/");
  // Wait for a real read in the same mount batch before checking for absent reads.
  await page.waitForFunction(() => performance.getEntriesByName("blob:stored").length > 0);
  const reads = await page.evaluate(() =>
    performance
      .getEntriesByType("mark")
      .map((entry) => entry.name)
      .filter((name) => name.startsWith("blob:"))
      .sort(),
  );
  expect(reads).toEqual(["blob:data", "blob:stored"]);

  const touch = isMobile ? await page.context().newCDPSession(page) : null;
  for (const [id, text] of [
    ["note", "# note\n\nText"],
    ["link", "[link](https://example.org/)"],
  ]) {
    const card = page.locator(`[data-note-id="${id}"]`);
    const save = touch
      ? page.getByRole("button", { name: "Save selected cards" })
      : card.getByRole("button", { name: "Save card as a file" });
    if (touch) {
      // A tap opens the card. Hold until the selection toolbar appears.
      await expect(card).toBeInViewport();
      const { x, y, width, height } = (await card.boundingBox())!;
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
      });
      await expect(save).toBeVisible();
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await card.hover();
    }
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      touch ? save.tap() : save.click(),
    ]);
    expect(await readFile(await file.path(), "utf8")).toBe(text);
    if (touch) await page.getByRole("button", { name: "Deselect all" }).tap();
  }
});
