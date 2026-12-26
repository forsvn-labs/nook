import { expect, test, type Page } from "@playwright/test";
import type { BoardPackNote } from "../src/lib/board-pack";

// Canvas tools: click model, hotkeys, undo, eight-way resize, media drag, zoom
// anchoring, and stability under hover. Mouse and keyboard on desktop; the
// touch tests at the end run on the mobile project.

const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const card = (
  id: string,
  x: number,
  y: number,
  extra: Partial<BoardPackNote> = {},
): BoardPackNote => ({
  id,
  title: `Card ${id}`,
  color: "yellow",
  x,
  y,
  width: 240,
  height: 200,
  zIndex: 1,
  createdAt: 1,
  fields: {},
  ...extra,
});

async function open(page: Page, notes: BoardPackNote[], groups: object[] = []) {
  await page.goto("/");
  await page
    .getByLabel("Open a Nook file", { exact: true })
    .first()
    .setInputFiles({
      name: "fixture.nook.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          format: "nook.board",
          version: 1,
          exportedAt: "2026-11-09T00:00:00Z",
          board: { name: "Tools" },
          viewport: { panX: 0, panY: 0, zoom: 1 },
          groups,
          notes,
        }),
      ),
    });
  await expect(cards(page)).toHaveCount(notes.length);
}

const cards = (page: Page) => page.locator("[data-note-id]");
const shell = (page: Page, id: string) =>
  cards(page).filter({
    has: page.getByRole("group", { name: new RegExp(`Card ${id}\\b`) }),
  });
const selection = (page: Page, count: number) =>
  page.getByRole("toolbar", { name: `${count} selected cards` });
/** World rectangle, read from the inline style React and the gestures share. */
const world = (page: Page, id: string) =>
  shell(page, id).evaluate((element) => {
    if (!(element instanceof HTMLElement)) return [];
    const m = new DOMMatrix(element.style.transform);
    return [m.m41, m.m42, parseFloat(element.style.width), parseFloat(element.style.height)].map(
      Math.round,
    );
  });
const zoomLabel = (page: Page) => page.getByRole("button", { name: "Reset zoom to 100%" });

async function dragBy(page: Page, x: number, y: number, dx: number, dy: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 2 });
  await page.mouse.move(x + dx, y + dy, { steps: 2 });
  await page.mouse.up();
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

test.describe("mouse and keyboard", () => {
  test.skip(({ isMobile }) => isMobile, "needs a mouse and a keyboard");

  test("N adds a text card, Escape closes it, Backspace deletes it, undo brings it back", async ({
    page,
  }) => {
    await page.goto("/");
    await page.keyboard.press("n");
    const editor = page.getByRole("dialog", { name: "Edit note" });
    await expect(editor).toBeVisible();
    await page.getByRole("textbox", { name: "Note title" }).fill("From the N key");
    // Focus outside the panel must not trap people in the editor.
    await page.evaluate(() =>
      document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null,
    );
    await page.keyboard.press("Escape");
    await expect(editor).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "From the N key" })).toBeVisible();
    await expect(selection(page, 1)).toBeVisible();
    await page.keyboard.press("Backspace");
    await expect(cards(page)).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(cards(page)).toHaveCount(1);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(cards(page)).toHaveCount(0);
  });

  test("typing n in a field, or Command N, never adds a card", async ({ page }) => {
    await open(page, [card("typing", 200, 200)]);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.keyboard.type("nnn");
    await expect(page.getByRole("dialog").getByRole("combobox")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.evaluate(() =>
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "n", code: "KeyN", metaKey: true, bubbles: true }),
      ),
    );
    await expect(cards(page)).toHaveCount(1);
    await expect(page.getByRole("dialog", { name: "Edit note" })).toHaveCount(0);
  });

  for (const feature of ["editor", "search"]) {
    test(`a failed ${feature} download leaves the board usable and can be retried`, async ({
      page,
      context,
    }) => {
      const scripts: string[] = [];
      page.on("request", (request) => {
        if (request.resourceType() === "script") scripts.push(request.url());
      });
      await open(page, [card("one", 100, 200)]);
      await dragBy(page, 200, 300, 120, 40);
      await expect.poll(() => world(page, "one")).toEqual([220, 240, 240, 200]);
      await page.getByRole("heading", { name: "Card one" }).click();
      const shortcut = feature === "editor" ? "Enter" : "ControlOrMeta+k";
      const startup = scripts.slice();
      await context.setOffline(true);
      const failed = page.waitForEvent("requestfailed", (r) => r.resourceType() === "script");
      await page.keyboard.press(shortcut);
      const url = (await failed).url();
      expect(startup).not.toContain(url);
      await expect(page.getByText(/Check your connection and try again/)).toBeVisible();
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => world(page, "one")).toEqual([228, 240, 240, 200]);
      expect(scripts.filter((s) => s === url)).toHaveLength(1);

      await context.setOffline(false);
      await page.keyboard.press(shortcut);
      const dialog = page.getByRole("dialog");
      if (feature === "editor") {
        await expect(dialog.getByRole("textbox", { name: "Note title" })).toHaveValue("Card one");
      } else {
        await dialog.getByRole("combobox").fill("Card one");
        await expect(dialog.getByText("Card one")).toBeVisible();
      }
      expect(scripts.filter((s) => s === url)).toHaveLength(2);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await page.keyboard.press("ControlOrMeta+z");
      await expect.poll(() => world(page, "one")).toEqual([220, 240, 240, 200]);
      await page.keyboard.press("ControlOrMeta+z");
      await expect.poll(() => world(page, "one")).toEqual([100, 200, 240, 200]);
    });
  }

  test("click selects, Enter and double-click open, Escape clears", async ({ page }) => {
    await open(page, [card("one", 100, 200), card("two", 420, 200)]);
    await page.getByRole("heading", { name: "Card one" }).click();
    await expect(selection(page, 1)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Card one");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(selection(page, 1)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("toolbar", { name: /selected cards/ })).toHaveCount(0);
    await page.getByRole("heading", { name: "Card two" }).dblclick();
    await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Card two");
  });

  test("Delete on a focused card of a multi-selection removes the whole selection", async ({
    page,
  }) => {
    await open(page, [card("one", 100, 200), card("two", 420, 200), card("three", 740, 200)]);
    await page.getByRole("heading", { name: "Card one" }).click();
    await page.getByRole("heading", { name: "Card two" }).click({ modifiers: ["Shift"] });
    await expect(selection(page, 2)).toBeVisible();
    await page.keyboard.press("Delete");
    await expect(cards(page)).toHaveCount(1);
  });

  test("Ctrl+D commits 25 guest notes once and selects only the copies", async ({ page }) => {
    await open(
      page,
      Array.from({ length: 25 }, (_, i) =>
        card(String(i), 50 + (i % 5) * 225, 50 + Math.floor(i / 5) * 120, { zIndex: 25 - i }),
      ),
    );
    await page.keyboard.press("Control+a");
    const picked = page.locator(".canvas-card-shell.is-selected");
    await expect(picked).toHaveCount(25);
    const profile = process.env.NOOK_DUPLICATE_PROFILE;
    if (profile) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: profile === "offline",
        latency: 150,
        downloadThroughput: 200000,
        uploadThroughput: 93750,
      });
    }
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.transaction.db.name === "nook-guest-state" && args[1] === "notes") {
          this.transaction.addEventListener("complete", () => performance.mark("commit"), true);
        }
        return put.apply(this, args);
      };
      const originals = new Set(
        [...document.querySelectorAll("[data-note-id]")].map((el) =>
          el.getAttribute("data-note-id"),
        ),
      );
      window.addEventListener(
        "keydown",
        (e) => {
          if (e.ctrlKey && e.key === "d") performance.mark("duplicate");
        },
        true,
      );
      const observer = new MutationObserver(() => {
        const selected = [...document.querySelectorAll(".canvas-card-shell.is-selected")];
        if (
          selected.length === 25 &&
          selected.every((el) => !originals.has(el.getAttribute("data-note-id")))
        ) {
          performance.mark("copies-selected");
          observer.disconnect();
        }
      });
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["class"],
      });
    });
    await page.keyboard.press("Control+d");
    await expect(cards(page)).toHaveCount(50);
    await page.waitForFunction(() => performance.getEntriesByName("copies-selected").length);
    const result = await page.evaluate(() => {
      const start = performance.getEntriesByName("duplicate")[0].startTime;
      const commits = performance.getEntriesByName("commit");
      return {
        commits: commits.length,
        saved: commits.at(-1)!.startTime - start,
        selected: performance.getEntriesByName("copies-selected")[0].startTime - start,
      };
    });
    console.log(JSON.stringify(result));
    expect(result.commits).toBe(1);
    await page.keyboard.press("Control+z");
    await expect(cards(page)).toHaveCount(25);
  });

  for (const reason of ["limit", "quota"]) {
    test(`Ctrl+D keeps and undoes the copies that fit before the ${reason}`, async ({ page }) => {
      const count = reason === "limit" ? 48 : 3;
      await open(
        page,
        Array.from({ length: count }, (_, i) => card(String(i), 100, 200, { zIndex: count - i })),
      );
      if (reason === "quota") {
        await page.evaluate(() => {
          const put = IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put = function (...args) {
            if (args[1] === "notes" && args[0].notes.length > 5)
              throw new DOMException("Full", "QuotaExceededError");
            return put.apply(this, args);
          };
        });
      }
      await page.keyboard.press("Control+a");
      await page.keyboard.press("Control+d");
      if (reason === "limit") await page.getByRole("button", { name: "got it" }).click();
      else await expect(page.getByText("We couldn't add that card. Try again.")).toBeVisible();
      await expect(cards(page)).toHaveCount(count + 2);
      const selected = page.locator(".canvas-card-shell.is-selected h3");
      await expect(selected).toHaveCount(2);
      expect((await selected.allTextContents()).sort()).toEqual([
        `Card ${count - 2}`,
        `Card ${count - 1}`,
      ]);
      await page.keyboard.press("Control+z");
      await expect(cards(page)).toHaveCount(count);
    });
  }

  test("duplicate, move, resize, and color each undo and redo", async ({ page }) => {
    await open(page, [card("one", 100, 200)]);
    await page.getByRole("heading", { name: "Card one" }).click();
    await page.keyboard.press("ControlOrMeta+d");
    await expect(cards(page)).toHaveCount(2);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(cards(page)).toHaveCount(1);

    await dragBy(page, 200, 300, 120, 40);
    await expect.poll(() => world(page, "one")).toEqual([220, 240, 240, 200]);
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => world(page, "one")).toEqual([100, 200, 240, 200]);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect.poll(() => world(page, "one")).toEqual([220, 240, 240, 200]);

    // Quick nudges are one step.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => world(page, "one")).toEqual([236, 240, 240, 200]);
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => world(page, "one")).toEqual([220, 240, 240, 200]);
  });

  test("held arrows undo and redo in one write each, relative to another tab", async ({ page }) => {
    await open(page, [card("one", 100, 200)]);
    await page.keyboard.press("Control+a");
    for (let i = 0; i < 4; i++) await page.keyboard.down("ArrowRight");
    await page.keyboard.up("ArrowRight");
    await page.keyboard.press("Shift+ArrowUp");
    await expect.poll(() => world(page, "one")).toEqual([132, 160, 240, 200]);

    const other = await page.context().newPage();
    await other.goto("/");
    await expect.poll(() => world(other, "one")).toEqual([132, 160, 240, 200]);
    await other.keyboard.press("Control+a");
    await other.keyboard.press("ArrowLeft");
    await expect.poll(() => world(page, "one")).toEqual([124, 160, 240, 200]);
    await other.close();

    const writes = await page.evaluateHandle(() => {
      const count = { writes: 0 };
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (args[1] === "notes") count.writes++;
        return put.apply(this, args);
      };
      return count;
    });
    await page.keyboard.press("Control+z");
    await expect.poll(() => world(page, "one")).toEqual([92, 200, 240, 200]);
    expect(await writes.jsonValue()).toEqual({ writes: 1 });
    await page.keyboard.press("Control+Shift+z");
    await expect.poll(() => world(page, "one")).toEqual([124, 160, 240, 200]);
    expect(await writes.jsonValue()).toEqual({ writes: 2 });
  });

  test("undoing a delete restores the drop space membership", async ({ page }) => {
    await open(
      page,
      [card("one", 120, 260)],
      [{ id: "space", title: "Trip", x: 80, y: 180, width: 420, height: 340, noteIds: ["one"] }],
    );
    await page.getByRole("heading", { name: "Card one" }).click();
    await page.keyboard.press("Backspace");
    await expect(cards(page)).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(cards(page)).toHaveCount(1);
    // The space still carries the card.
    await dragBy(page, 420, 480, 100, 30);
    await expect.poll(() => world(page, "one")).toEqual([220, 290, 240, 200]);
  });

  test("every edge and corner resizes; the opposite side stays put", async ({ page }) => {
    await open(page, [card("one", 300, 250)]);
    await page.getByRole("heading", { name: "Card one" }).click();
    const cases = [
      ["nw", [260, 220, 280, 230]],
      ["ne", [300, 220, 200, 230]],
      ["sw", [260, 250, 280, 170]],
      ["se", [300, 250, 200, 170]],
      ["n", [300, 220, 240, 230]],
      ["s", [300, 250, 240, 170]],
      ["w", [260, 250, 280, 200]],
      ["e", [300, 250, 200, 200]],
    ] as const;
    for (const [handle, expected] of cases) {
      const grip = cards(page).locator(`[data-handle="${handle}"]`);
      await grip.hover();
      const box = (await grip.boundingBox())!;
      await dragBy(page, box.x + box.width / 2, box.y + box.height / 2, -40, -30);
      await expect.poll(() => world(page, "one"), `${handle} handle`).toEqual([...expected]);
      await page.keyboard.press("ControlOrMeta+z");
      await expect.poll(() => world(page, "one")).toEqual([300, 250, 240, 200]);
    }
  });

  for (const count of [1, 2]) {
    test(`immediate undo clears the resize preview for ${count === 1 ? "a card" : "a selection"}`, async ({
      page,
    }) => {
      await open(page, [card("one", 100, 200), card("two", 400, 200)].slice(0, count));
      await page.keyboard.press("ControlOrMeta+a");
      const frame = page.locator(".selection-box");
      const grip = (count === 1 ? cards(page) : frame).locator('[data-handle="se"]');
      await grip.hover();
      const box = (await grip.boundingBox())!;
      await page.mouse.down();
      await page.mouse.move(
        box.x + box.width / 2 + (count === 1 ? 120 : 270),
        box.y + box.height / 2 + 100,
      );
      expect(await world(page, "one")).toEqual([100, 200, 360, 300]);
      // Run after the gesture's pointerup listener, before IndexedDB can complete.
      await page.evaluate(() => {
        window.addEventListener(
          "pointerup",
          () => {
            window.dispatchEvent(
              new KeyboardEvent("keydown", { key: "z", ctrlKey: true, cancelable: true }),
            );
          },
          { once: true },
        );
      });
      await page.mouse.up();
      await expect(page.getByText("Undid resize.", { exact: true })).toBeAttached();
      expect(await world(page, "one")).toEqual([100, 200, 240, 200]);
      if (count === 2) {
        expect(await world(page, "two")).toEqual([400, 200, 240, 200]);
        await expect(frame).toHaveCSS("width", "540px");
      }
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await expect.poll(() => world(page, "one")).toEqual([100, 200, 360, 300]);
      await page.reload();
      await expect.poll(() => world(page, "one")).toEqual([100, 200, 360, 300]);
    });
  }

  test("two selected cards scale together with one guest write per resize, undo and redo", async ({
    page,
  }) => {
    await open(page, [card("one", 100, 200), card("two", 400, 200)]);
    await page.keyboard.press("ControlOrMeta+a");
    await expect(selection(page, 2)).toBeVisible();
    await page.evaluate(() => {
      const open = indexedDB.open.bind(indexedDB);
      indexedDB.open = (name, version) => {
        if (name === "nook-guest-state") performance.mark("guest-open");
        return open(name, version);
      };
    });
    const opens = () => page.evaluate(() => performance.getEntriesByName("guest-open").length);
    const handle = page.locator('.selection-box [data-handle="se"]');
    const box = (await handle.boundingBox())!;
    await dragBy(page, box.x + 6, box.y + 6, 270, 100);
    await expect.poll(() => world(page, "one")).toEqual([100, 200, 360, 300]);
    await expect.poll(() => world(page, "two")).toEqual([550, 200, 360, 300]);
    expect(await opens()).toBe(1);
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => world(page, "two")).toEqual([400, 200, 240, 200]);
    expect(await opens()).toBe(2);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect.poll(() => world(page, "two")).toEqual([550, 200, 360, 300]);
    expect(await opens()).toBe(3);
    await page.reload();
    await expect.poll(() => world(page, "one")).toEqual([100, 200, 360, 300]);
    await expect.poll(() => world(page, "two")).toEqual([550, 200, 360, 300]);
  });

  test("a drop space resizes from its corner and undoes", async ({ page }) => {
    await open(
      page,
      [card("one", 700, 200)],
      [{ id: "space", title: "Trip", x: 100, y: 200, width: 400, height: 300, noteIds: [] }],
    );
    const space = page.locator("[data-group-id]");
    await space.hover();
    const box = (await space.locator('[data-handle="se"]').boundingBox())!;
    await dragBy(page, box.x + 6, box.y + 6, 60, 50);
    await expect(space).toHaveCSS("width", "460px");
    await expect(space).toHaveCSS("height", "350px");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(space).toHaveCSS("width", "400px");
  });

  test("an image card drags from its picture and does not open", async ({ page }) => {
    await open(page, [
      card("pic", 200, 200, {
        fields: { kind: "image", mime: "image/png", fileName: "pic.png" },
        blob: { mime: "image/png", dataUrl: `data:image/png;base64,${png}` },
      }),
    ]);
    await expect(page.locator("[data-note-id] img").first()).toBeVisible();
    await dragBy(page, 320, 290, 90, 60);
    await expect.poll(() => world(page, "pic")).toEqual([290, 260, 240, 200]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // Corner resize keeps the proportions of a picture.
    await page.mouse.click(400, 350);
    const box = (await shell(page, "pic")
      .getByRole("button", { name: /Resize card/ })
      .boundingBox())!;
    await dragBy(page, box.x + 6, box.y + 6, 120, 0);
    await expect.poll(() => world(page, "pic")).toEqual([290, 260, 360, 300]);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("clicking and dropping never re-order cards in the document", async ({ page }) => {
    await open(page, [card("one", 100, 200), card("two", 400, 200), card("three", 700, 200)]);
    const order = () =>
      cards(page).evaluateAll((all) => all.map((el) => el.getAttribute("data-note-id")));
    const before = await order();
    await page.getByRole("heading", { name: "Card one" }).click();
    await dragBy(page, 200, 300, 200, 60);
    await expect.poll(() => world(page, "one")).toEqual([300, 260, 240, 200]);
    await expect
      .poll(() =>
        shell(page, "one").evaluate((el) => (el instanceof HTMLElement ? +el.style.zIndex : 0)),
      )
      .toBeGreaterThan(1);
    expect(await order()).toEqual(before);
  });

  test("hover does not move a card under the pointer", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await open(page, [card("one", 200, 200)]);
    const face = page.locator(".sticky-note");
    await expect
      .poll(() => shell(page, "one").evaluate((el) => el.getAnimations({ subtree: true }).length))
      .toBe(0);
    const rect = () => face.evaluate((el) => JSON.stringify(el.getBoundingClientRect()));
    const before = await rect();
    await page.mouse.move(320, 300);
    await expect(page.locator(".card-toolbar")).toHaveCSS("opacity", "1");
    expect(await rect()).toBe(before);
  });

  test("only active card tools track zoom, including during fade-out", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await open(page, [card("one", 300, 200), card("two", 650, 200)]);
    await page.keyboard.press("-");
    await expect(page.locator(".canvas-container")).not.toHaveCSS("--canvas-zoom", "1");
    const note = cards(page).first();
    const grip = note.getByRole("button", { name: /Resize card/ });
    await expect(note).toHaveCSS("--canvas-zoom", "1");

    await note.hover();
    await expect(grip).toHaveCSS("opacity", "1");
    expect((await grip.boundingBox())!.width).toBeCloseTo(26, 1);
    await page.mouse.move(0, 0);
    await expect(grip).toHaveCSS("opacity", "0");

    await page.locator(".canvas-grid").focus();
    await page.keyboard.press("Tab");
    await expect(note.getByRole("group")).toBeFocused();
    await expect(cards(page).last()).toHaveCSS("--canvas-zoom", "1");
    await expect(grip).toHaveCSS("opacity", "1");
    // Force layout in the same frame as blur, while the grip is still visible.
    const width = await grip.evaluate((el) => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      return el.getBoundingClientRect().width;
    });
    expect(width).toBeCloseTo(26, 1);
    await expect(grip).toHaveCSS("opacity", "0");
    await expect(note).toHaveCSS("--canvas-zoom", "1");
  });

  test("hidden card tools do not catch clicks above a card", async ({ page }) => {
    await open(page, [card("one", 200, 260)]);
    await page.mouse.dblclick(260, 240);
    await expect(page.getByRole("dialog", { name: "Edit note" })).toBeVisible();
    await expect(cards(page)).toHaveCount(2);
  });

  test("wheel zoom keeps the point under the cursor, and keys zoom around the center", async ({
    page,
  }) => {
    await open(page, [card("one", 300, 200)]);
    const point = async (x: number, y: number) => {
      const box = (await shell(page, "one").boundingBox())!;
      return [(x - box.x) / box.width, (y - box.y) / box.height];
    };
    const at = await point(360, 260);
    await page.mouse.move(360, 260);
    await page.keyboard.down("ControlOrMeta");
    for (let i = 0; i < 3; i += 1) await page.mouse.wheel(0, -120);
    await page.keyboard.up("ControlOrMeta");
    await expect(zoomLabel(page)).not.toHaveText("100%");
    // The label updates live. Measure the next anchor after the wheel gesture settles.
    await expect(page.locator(".canvas-grid")).not.toHaveClass(/canvas-interacting/);
    const after = await point(360, 260);
    expect(after[0]).toBeCloseTo(at[0], 1);
    expect(after[1]).toBeCloseTo(at[1], 1);

    const { width, height } = page.viewportSize()!;
    const center = await point(width / 2, height / 2);
    const label = await zoomLabel(page).textContent();
    await page.keyboard.press("-");
    await expect(zoomLabel(page)).not.toHaveText(label!);
    const moved = await point(width / 2, height / 2);
    expect(moved[0]).toBeCloseTo(center[0], 1);
    expect(moved[1]).toBeCloseTo(center[1], 1);
    await page.keyboard.press("ControlOrMeta+0");
    await expect(zoomLabel(page)).toHaveText("100%");
  });

  test("the dot grid travels with the cards", async ({ page }) => {
    await open(page, [card("one", 300, 300)]);
    const canvas = page.getByRole("region", { name: "Cards canvas" });
    const read = async () => {
      const grid = await canvas.evaluate((node) =>
        getComputedStyle(node).backgroundPosition.split(",")[0]!.split(" ").map(parseFloat),
      );
      const box = await shell(page, "one").boundingBox();
      return [box!.x - grid[0]!, box!.y - grid[1]!];
    };
    const before = await read();
    await page.mouse.move(700, 600);
    await page.mouse.wheel(90, 45);
    await expect.poll(async () => (await shell(page, "one").boundingBox())!.x).toBeLessThan(250);
    const after = await read();
    expect(after[0]).toBeCloseTo(before[0]!, 0);
    expect(after[1]).toBeCloseTo(before[1]!, 0);
  });

  test("Space changes the cursor at the pointer without covering cards or handles", async ({
    page,
  }) => {
    await open(page, [card("one", 300, 200), card("two", 600, 200)]);
    const title = page.getByRole("heading", { name: "Card one" });
    await title.click();
    const other = page.getByRole("heading", { name: "Card two" });
    const normal = await other.evaluate((el) => getComputedStyle(el).cursor);
    const grip = shell(page, "one").getByRole("button", { name: /Resize card/ });
    await page.keyboard.down("Space");
    await expect(title).toHaveCSS("cursor", "grabbing");
    expect(await other.evaluate((el) => getComputedStyle(el).cursor)).toBe(normal);
    await grip.hover();
    await expect(grip).toHaveCSS("cursor", "grabbing");
    await page.keyboard.up("Space");
    await expect(grip).toHaveCSS("cursor", "nwse-resize");

    await title.hover();
    const before = (await title.boundingBox())!;
    await page.mouse.wheel(0, 40);
    await expect.poll(async () => (await title.boundingBox())!.y).toBeLessThan(before.y);
    await expect(page.locator(".canvas-grid")).not.toHaveClass(/canvas-interacting/);
    await title.hover();
    await expect(title).toHaveCSS("cursor", normal);
  });

  test("window blur releases a middle-button pan", async ({ page }) => {
    await open(page, [card("one", 300, 200)]);
    const grid = page.locator(".canvas-grid");
    await page.mouse.move(400, 300);
    await page.mouse.down({ button: "middle" });
    await expect(grid).toHaveClass(/canvas-interacting/);
    expect(await grid.evaluate((el) => getComputedStyle(el, "::after").cursor)).toBe("grabbing");
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    expect(await grid.evaluate((el) => el.classList.contains("canvas-interacting"))).toBe(false);
    await page.mouse.up({ button: "middle" });
  });

  test("panning blocks hits on selected resize handles until release", async ({ page }) => {
    await open(page, [card("one", 300, 200)]);
    await page.getByRole("heading", { name: "Card one" }).click();
    const grip = shell(page, "one").getByRole("button", { name: /Resize card/ });
    const hitsGrip = () =>
      grip.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      });
    await expect.poll(hitsGrip).toBe(true);
    await page.mouse.move(700, 500);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(750, 510);
    await expect(page.locator(".canvas-grid")).toHaveClass(/canvas-interacting/);
    expect(await hitsGrip()).toBe(false);
    await page.mouse.up({ button: "middle" });
    await expect.poll(hitsGrip).toBe(true);
  });

  test("Space pans even right after clicking a card", async ({ page }) => {
    await open(page, [card("one", 300, 200)]);
    await page.getByRole("heading", { name: "Card one" }).click();
    const position = () =>
      shell(page, "one").evaluate(async (card) => {
        const layer = card.closest<HTMLElement>(".canvas-container")!;
        // Even the 0.01 ms reduced-motion transition can show the previous frame at keyup.
        const transition = layer
          .getAnimations()
          .find((a) => a instanceof CSSTransition && a.transitionProperty === "transform");
        await transition?.finished;
        const { x, y } = card.getBoundingClientRect();
        const pan = new DOMMatrix(layer.style.transform);
        return { x, y, panX: pan.m41, panY: pan.m42 };
      });
    const before = await position();
    await page.keyboard.down("Space");
    await dragBy(page, 400, 300, 80, 50);
    await page.keyboard.up("Space");
    const after = await position();
    expect([after.panX - before.panX, after.panY - before.panY]).toEqual([80, 50]);
    expect([after.x - before.x, after.y - before.y]).toEqual([80, 50]);
    expect(await world(page, "one")).toEqual([300, 200, 240, 200]);
    await expect(selection(page, 1)).toBeVisible();
  });

  test("drag blocks hits without changing inherited styles on stationary cards", async ({
    page,
  }) => {
    await open(
      page,
      [card("one", 120, 200), card("two", 900, 200)],
      [{ id: "trip", title: "Trip", x: 500, y: 180, width: 320, height: 300, noteIds: [] }],
    );
    const stationary = shell(page, "two");
    const styles = () =>
      stationary.evaluate((el) => {
        const { cursor, pointerEvents, userSelect } = getComputedStyle(el);
        return { cursor, pointerEvents, userSelect };
      });
    const hit = () =>
      stationary.evaluate((el) => el.contains(document.elementFromPoint(1000, 300)));
    const before = await styles();
    expect(await hit()).toBe(true);
    await page.mouse.move(220, 300);
    await page.mouse.down();
    await page.mouse.move(600, 300, { steps: 4 });
    await expect(page.locator(".canvas-space-hot")).toHaveCount(1);
    expect(await hit()).toBe(false);
    expect(await styles()).toEqual(before);
    await expect(shell(page, "one")).toHaveCSS("cursor", "grabbing");
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
    await page.mouse.up();
    expect(await hit()).toBe(true);
    await expect(page.locator(".canvas-space-hot")).toHaveCount(0);
    await expect.poll(() => world(page, "one")).toEqual([500, 200, 240, 200]);
  });

  test("Escape cancels a drag and keeps the selection", async ({ page }) => {
    await open(page, [card("one", 300, 200)]);
    await page.mouse.move(400, 300);
    await page.mouse.down();
    await page.mouse.move(500, 380, { steps: 4 });
    await page.keyboard.press("Escape");
    await page.mouse.up();
    expect(await world(page, "one")).toEqual([300, 200, 240, 200]);
    await expect(selection(page, 1)).toBeVisible();
  });

  test("Alt-drag leaves a copy behind, and one undo removes it", async ({ page }) => {
    await open(page, [card("one", 200, 200)]);
    await page.keyboard.down("Alt");
    await dragBy(page, 300, 300, 300, 0);
    await page.keyboard.up("Alt");
    await expect(cards(page)).toHaveCount(2);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(cards(page)).toHaveCount(1);
    await expect.poll(() => world(page, "one")).toEqual([200, 200, 240, 200]);
  });

  test("question mark lists the shortcuts, F adds a space", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("f");
    await expect(page.locator("[data-group-id]")).toHaveCount(1);
    await page.keyboard.press("Shift+?");
    await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("deleting from the editor offers undo", async ({ page }) => {
    await open(page, [card("one", 200, 200)]);
    await page.getByRole("heading", { name: "Card one" }).dblclick();
    await page.getByRole("button", { name: "Move note to trash" }).click();
    await expect(cards(page)).toHaveCount(0);
    await page.getByRole("button", { name: "undo", exact: true }).click();
    await expect(cards(page)).toHaveCount(1);
  });
});

test.describe("touch", () => {
  test.skip(({ isMobile }) => !isMobile, "needs touch");

  test("holding a card selects it, then taps add cards instead of opening", async ({ page }) => {
    await open(page, [
      card("one", 20, 160, { width: 160, height: 160 }),
      card("two", 210, 160, { width: 160, height: 160 }),
    ]);
    const client = await page.context().newCDPSession(page);
    const point = { x: 90, y: 260 };
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await expect(selection(page, 1)).toBeVisible();
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.touchscreen.tap(280, 260);
    await expect(selection(page, 2)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("two fingers on a card pinch the view and leave the card alone", async ({ page }) => {
    await open(page, [card("one", 40, 200)]);
    const client = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", gap: number) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchEnd"
            ? []
            : [
                { x: 160 - gap, y: 300, id: 0 },
                { x: 160 + gap, y: 300, id: 1 },
              ],
      });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 120, y: 300, id: 0 }],
    });
    await touch("touchStart", 40);
    await touch("touchMove", 60);
    await touch("touchMove", 80);
    await touch("touchEnd", 0);
    await expect(zoomLabel(page)).not.toHaveText("100%");
    expect(await world(page, "one")).toEqual([40, 200, 240, 200]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});
