import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("notes and links without stored files skip startup media reads and save as Markdown", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const cards = [
      { _id: "legacy" },
      { _id: "note", kind: "note", description: "<p>Text</p>" },
      { _id: "link", kind: "link", href: "https://example.org/" },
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
          x: 60 + index * 260,
          y: 160,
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

  for (const [id, text] of [
    ["note", "# note\n\nText"],
    ["link", "[link](https://example.org/)"],
  ]) {
    const card = page.locator(`[data-note-id="${id}"]`);
    await card.hover();
    const download = page.waitForEvent("download");
    await card.getByRole("button", { name: "Save card as a file" }).click();
    const file = await download;
    expect(await readFile(await file.path(), "utf8")).toBe(text);
  }
});
