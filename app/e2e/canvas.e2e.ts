import { expect, test, type Page } from "@playwright/test";
import type { BoardPackNote } from "../src/lib/board-pack";

// Canvas interaction regressions: placement, selection, keyboard, resize,
// drag under pan, and toolbar layout. Desktop uses mouse and hover; mobile
// (Pixel 7 emulation) checks layout and touch-reachable controls only.

const card = (
  id: string,
  x: number,
  y: number,
  width = 240,
  height = 240,
  zIndex = 1,
): BoardPackNote => ({
  id,
  title: `Card ${id}`,
  color: "yellow",
  x,
  y,
  width,
  height,
  zIndex,
  createdAt: 1,
  fields: {},
});
const pack = (notes: BoardPackNote[]) => ({
  format: "nook.board",
  version: 1,
  exportedAt: "2026-11-09T00:00:00Z",
  board: { name: "Canvas fixture" },
  viewport: { panX: 0, panY: 0, zoom: 1 },
  groups: [],
  notes,
});

async function openPack(page: Page, notes: BoardPackNote[]) {
  await page
    .getByLabel("Open a Nook file", { exact: true })
    .first()
    .setInputFiles({
      name: "fixture.nook.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(pack(notes))),
    });
  await expect(page.locator("[data-note-id]")).toHaveCount(notes.length);
}

async function pasteText(page: Page, text: string) {
  await page.evaluate((value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    window.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, text);
}

async function cardRects(page: Page) {
  return page.locator("[data-note-id]").evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        id: element.getAttribute("data-note-id") ?? "",
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      };
    }),
  );
}

function overlaps(a: { x: number; y: number; width: number; height: number }, b: typeof a) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

async function shellOf(page: Page, title: string) {
  return page
    .locator("[data-note-id]")
    .filter({ has: page.getByRole("group", { name: new RegExp(title) }) });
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

test("empty-state headline renders in the board display face", async ({ page }) => {
  await page.goto("/");
  const headline = page.getByText("Feed me a file.", { exact: true });
  await expect(headline).toBeVisible();
  expect(await headline.evaluate((element) => getComputedStyle(element).fontFamily)).toContain(
    "Baloo 2",
  );
});

test("Vietnamese diacritics render with bundled fonts, not a system fallback", async ({ page }) => {
  await page.goto("/home");
  const probes = [
    ["font-probe-body", "var(--font-body)"],
    ["font-probe-mono", "var(--font-mono)"],
    ["font-probe-display", "var(--font-display)"],
  ] as const;
  await page.evaluate(async (items) => {
    for (const [id, family] of items) {
      const probe = document.createElement("p");
      probe.id = id;
      probe.textContent = "Sắp tới em và vợ";
      probe.style.cssText = `font-family:${family};font-size:32px`;
      document.body.append(probe);
    }
    await Promise.all([
      document.fonts.load('32px "Be Vietnam Pro"', "Sắp tới em và vợ"),
      document.fonts.load('32px "Source Code Pro"', "Sắp tới em và vợ"),
      document.fonts.load("32px Fraunces", "Sắp tới em và vợ"),
    ]);
    await document.fonts.ready;
  }, probes);

  // CDP reports the font family actually used for each glyph. A missing
  // Vietnamese glyph would appear here as a system fallback such as Times.
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument");
  const used: Record<string, string[]> = {};
  for (const [id] of probes) {
    const { nodeId } = await client.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: `#${id}`,
    });
    const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId });
    used[id] = fonts.map((font) => font.familyName);
  }

  expect(used["font-probe-body"]).toEqual(["Be Vietnam Pro"]);
  expect(used["font-probe-mono"].join(" ")).toContain("Source Code Pro");
  expect(used["font-probe-display"]).toEqual(["Fraunces"]);
});

test("sticky notes batch overflow layout and reuse previews on select-all", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "Chromium layout counters");
  // Keep more previews mounted than the shared HTML cache holds. Select-all
  // must also mount the distant cards, without re-parsing the near ones.
  const near = 320;
  const total = 400;
  await page.addInitScript(
    ({ near, total }) => {
      const notes = Array.from({ length: total }, (_, i) => ({
        _id: `card${i}`,
        _creationTime: 1,
        boardId: "guest-board",
        userId: "guest",
        title: `Note ${i}`,
        description: `<p><strong>${i < near ? "near" : "far"} ${i}</strong></p><p>${"Long line. ".repeat(30)}</p>`,
        color: "pink",
        x: i < near ? (i % 20) * 40 : 3000,
        y: Math.floor(i / 20) * 30,
        width: 240,
        height: 240,
        zIndex: i + 1,
        trashed: false,
      }));
      localStorage.setItem("nook_guest_notes", JSON.stringify(notes));
    },
    { near, total },
  );
  const client = await page.context().newCDPSession(page);
  await client.send("Performance.enable");
  const layouts = async () => {
    const { metrics } = await client.send("Performance.getMetrics");
    return metrics.find((metric) => metric.name === "LayoutCount")!.value;
  };
  await page.goto("/");
  const faded = page.locator(".sticky-note > [data-overflow]");
  await expect(faded).toHaveCount(near);
  const mount = await layouts();
  await page.evaluate(() => {
    const parse = DOMParser.prototype.parseFromString;
    DOMParser.prototype.parseFromString = function (source, type) {
      if (String(source).includes("<strong>near ")) performance.mark("reparsed");
      return parse.call(this, source, type);
    };
  });
  await page.keyboard.press("ControlOrMeta+a");
  await expect(page.locator(".is-selected .note-rich")).toHaveCount(total);
  await expect(faded).toHaveCount(total);
  // Allow startup, font and paint work. A layout per overflowing note fails by a wide margin.
  expect.soft(mount, "mount layouts").toBeLessThan(40);
  expect.soft((await layouts()) - mount, "select-all layouts").toBeLessThan(20);
  expect(await page.evaluate(() => performance.getEntriesByName("reparsed").length)).toBe(0);
});

test("card meta actions stay clear of the text on short cards", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name === "mobile",
    "layout is width-independent; desktop covers the regression",
  );
  await page.goto("/");
  const long =
    "Sắp tới em và vợ em có tổ chức đám cưới ở Sài Gòn, ngày 22.11, em gửi thiệp mời ở đây nha, thiệp cứng 2vc em cũng có chuẩn bị, có gì cho em xin địa chỉ";
  const meta = (
    height: number,
    id: string,
    description: string,
    fields: BoardPackNote["fields"],
  ) => ({
    ...card(id, 40 + ["tight", "roomy", "short", "both"].indexOf(id) * 280, 120, 240, height),
    description,
    fields,
  });
  await openPack(page, [
    meta(200, "tight", `<p>${long}</p>`, { htmlAlt: `<p>${long}</p>` }),
    meta(330, "roomy", `<p>${long}</p>`, { htmlAlt: `<p>${long}</p>` }),
    meta(240, "short", "<p>Ngắn thôi.</p>", { htmlAlt: "<p>Ngắn thôi.</p>" }),
    meta(330, "both", `<p>${long}</p>`, { htmlAlt: `<p>${long}</p>`, textPreview: "a,b\n1,2" }),
  ]);

  const shells = page.locator("[data-note-id]");
  await expect(shells).toHaveCount(4);
  // A full five-line preview leaves no room for the chip at 200px; it must hide,
  // not slide out of the card.
  await expect(shells.nth(0).getByRole("button", { name: "rich HTML" })).toHaveCount(0);
  await expect(shells.nth(1).getByRole("button", { name: "rich HTML" })).toBeVisible();
  await expect(shells.nth(2).getByRole("button", { name: "rich HTML" })).toBeVisible();
  await expect(shells.nth(3).getByRole("button", { name: "copy CSV" })).toBeVisible();

  const boxes = await shells.evaluateAll((cards) =>
    cards.map((element) => {
      const rect = (value: Element) => {
        const box = value.getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height };
      };
      const text = element.querySelector(".note-rich");
      const chips = [...element.querySelectorAll("button")].filter((button) =>
        /rich HTML|copy CSV/.test(button.textContent ?? ""),
      );
      return { card: rect(element), text: text ? rect(text) : null, chips: chips.map(rect) };
    }),
  );
  for (const cardBox of boxes) {
    for (const chip of cardBox.chips) {
      expect(cardBox.text && overlaps(chip, cardBox.text), "chip overlaps the text").toBe(false);
      expect(chip.y + chip.height, "chip leaves the card").toBeLessThanOrEqual(
        cardBox.card.y + cardBox.card.height,
      );
    }
  }
});

test("repeated pastes land under the pointer without stacking on each other", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "pointer-anchored paste needs a hovering pointer");
  await page.goto("/");
  await page.mouse.move(500, 420);
  for (const text of [
    "first thought",
    "https://example.com/second",
    '{"third": true}',
    "fourth thought",
  ]) {
    await pasteText(page, text);
    await expect.poll(async () => (await cardRects(page)).length).toBeGreaterThan(0);
  }
  await expect(page.locator("[data-note-id]")).toHaveCount(4);
  await page.mouse.move(5, 5);
  const rects = await cardRects(page);
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) expect(overlaps(rects[i], rects[j])).toBe(false);
  }
  // The first card centers on the pointer.
  const first = rects.find(
    (rect) =>
      rect.x <= 500 && rect.x + rect.width >= 500 && rect.y <= 420 && rect.y + rect.height >= 420,
  );
  expect(first).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath("paste-placement.png") });
});

test("sticky-note resize grip appears on hover, resizes, and Escape cancels", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "hover grip is a desktop behavior");
  await page.goto("/");
  await openPack(page, [card("resize", 100, 140)]);
  const shell = page.locator("[data-note-id]");
  const grip = shell.getByRole("button", { name: /Resize card/ });
  await expect(grip).toHaveCSS("opacity", "0");
  await shell.hover();
  await expect(grip).toHaveCSS("opacity", "1");
  const box = (await grip.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 40, { steps: 5 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(async () => (await shell.boundingBox())!.width).toBeCloseTo(240, 0);
  await shell.hover();
  const again = (await grip.boundingBox())!;
  await page.mouse.move(again.x + again.width / 2, again.y + again.height / 2);
  await page.mouse.down();
  await page.mouse.move(again.x + 80, again.y + 40, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.round((await shell.boundingBox())!.width))
    .toBeGreaterThan(300);
  await page.reload();
  await expect
    .poll(async () => Math.round((await page.locator("[data-note-id]").boundingBox())!.width))
    .toBeGreaterThan(300);
  // Keyboard resize for people who do not drag.
  await page
    .locator("[data-note-id]")
    .getByRole("button", { name: /Resize card/ })
    .focus();
  const before = (await page.locator("[data-note-id]").boundingBox())!.height;
  await page.keyboard.press("Shift+ArrowDown");
  await expect
    .poll(async () => Math.round((await page.locator("[data-note-id]").boundingBox())!.height))
    .toBe(Math.round(before + 40));
});

test("shift-click selects cards, Delete removes them, and one undo restores all", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "modifier clicks need a keyboard");
  await page.goto("/");
  await openPack(page, [card("a", 60, 140), card("b", 340, 140), card("c", 620, 140)]);
  for (const id of ["a", "b"]) {
    const box = (await (await shellOf(page, `Card ${id}`)).boundingBox())!;
    await page.keyboard.down("Shift");
    await page.mouse.click(box.x + 120, box.y + 120);
    await page.keyboard.up("Shift");
  }
  await expect(page.getByRole("toolbar", { name: "2 selected cards" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0); // Shift-click must not open the editor.
  await page.locator(".canvas-grid").focus();
  await page.keyboard.press("Delete");
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  await page.getByRole("button", { name: "undo" }).click();
  await expect(page.locator("[data-note-id]")).toHaveCount(3);
});

test("arrow keys nudge the selection and Escape clears it", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "keyboard nudge is checked on desktop");
  await page.goto("/");
  await openPack(page, [
    { ...card("nudge", 200, 200), description: "<p><strong>Keep me</strong></p>" },
  ]);
  await page.getByRole("heading", { name: "Card nudge" }).click();
  // Rewriting innerHTML would replace this child even if its text stayed the same.
  const preview = page.locator(".note-rich strong");
  const original = await preview.elementHandle();
  const before = (await page.locator("[data-note-id]").boundingBox())!;
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  await expect
    .poll(async () => {
      const after = (await page.locator("[data-note-id]").boundingBox())!;
      return [Math.round(after.x - before.x), Math.round(after.y - before.y)];
    })
    .toEqual([8, 40]);
  expect(await preview.evaluate((node, before) => node === before, original)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("toolbar", { name: /selected cards/ })).toHaveCount(0);
});

test("rich previews reflect formatting and title edits before and after reload", async ({
  page,
}) => {
  await page.goto("/");
  await openPack(page, [
    {
      ...card("plan", 200, 200),
      description: "<p>Card plan</p><p>Ship it</p>",
      fields: { htmlAlt: "<p>Card plan</p><p><strong>Ship it</strong></p>" },
    },
  ]);
  const preview = page.locator(".note-rich");
  await expect(preview).toHaveText("Ship it");
  await expect(preview.locator("strong")).toHaveCount(0);
  await page.getByRole("button", { name: "rich HTML" }).click();
  await expect(preview.locator("strong")).toHaveText("Ship it");

  await page.getByRole("heading", { name: "Card plan" }).dblclick();
  await page.getByLabel("Note title").fill("Release");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  const checkPreview = async () => {
    await expect(page.getByRole("heading", { name: "Release" })).toBeVisible();
    await expect(preview.locator("p")).toHaveText(["Card plan", "Ship it"]);
    await expect(preview.locator("strong")).toHaveText("Ship it");
  };
  await checkPreview();
  await page.reload();
  await checkPreview();
});

test("marquee selection uses each card's real size", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "marquee is a mouse gesture");
  await page.goto("/");
  await openPack(page, [card("small", 100, 200, 160, 160), card("far", 700, 200)]);
  // Sweep the empty strip right of the small card. The old hit test treated it as 240px wide.
  await page.mouse.move(300, 210);
  await page.mouse.down();
  await page.mouse.move(330, 260, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole("toolbar", { name: /selected cards/ })).toHaveCount(0);
  await page.mouse.move(80, 180);
  await page.mouse.down();
  await page.mouse.move(150, 260, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole("toolbar", { name: "1 selected cards" })).toBeVisible();
});

test("a dragged card stays under the pointer when the view scrolls mid-drag", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name === "mobile",
    "wheel scrolling during a drag is a desktop gesture",
  );
  await page.goto("/");
  await openPack(page, [card("drag", 300, 200), card("other", 900, 200, 240, 240, 5)]);
  const shell = await shellOf(page, "Card drag");
  const start = (await shell.boundingBox())!;
  const grabX = start.x + 120;
  const grabY = start.y + 100;
  await page.mouse.move(grabX, grabY);
  await page.mouse.down();
  await page.mouse.move(grabX + 60, grabY + 20, { steps: 5 });
  await page.mouse.wheel(0, 200);
  await page.mouse.move(grabX + 80, grabY + 20, { steps: 2 });
  // The grab point keeps the same offset inside the card. Pointer moves are
  // frame-aligned, so poll instead of reading one frame early.
  await expect
    .poll(async () => {
      const box = (await shell.boundingBox())!;
      return [Math.round(grabX + 80 - box.x), Math.round(grabY + 20 - box.y)];
    })
    .toEqual([120, 100]);
  const during = (await shell.boundingBox())!;
  await page.mouse.up();
  const after = (await shell.boundingBox())!;
  expect(Math.round(after.x)).toBe(Math.round(during.x));
  expect(Math.round(after.y)).toBe(Math.round(during.y));
  await expect(page.getByRole("dialog")).toHaveCount(0); // Drag release must not open the editor.
  // A moved card comes to the front.
  const zOf = (element: Element) =>
    element instanceof HTMLElement ? Number(element.style.zIndex) : 0;
  const z = await page
    .locator("[data-note-id]")
    .evaluateAll((elements) =>
      elements.map((element) =>
        element instanceof HTMLElement ? Number(element.style.zIndex) : 0,
      ),
    );
  const dragZ = await shell.evaluate(zOf);
  expect(dragZ).toBe(Math.max(...z));
});

test("fit view does not magnify a single card past 100%", async ({ page }) => {
  await page.goto("/");
  await openPack(page, [card("fit", 100, 100)]);
  await page.getByRole("button", { name: "Fit cards to view" }).click();
  await expect(page.getByRole("button", { name: "Reset zoom to 100%" })).toHaveText("100%");
});

test("Space activates a focused toolbar button instead of starting a pan", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Zoom in" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Reset zoom to 100%" })).toHaveText("115%");
});

test("selection toolbar never covers the capture dock or view controls", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await openPack(page, [card("x", 40, 160), card("y", 320, 160)]);
  await page.locator(".note-shell").first().focus();
  await page.keyboard.press("Space");
  const toolbar = page.getByRole("toolbar", { name: /selected cards/ });
  await expect(toolbar).toBeVisible();
  const bar = (await toolbar.boundingBox())!;
  for (const name of ["Add note", "Paste", "Zoom in", "Fit cards to view"]) {
    const box = (await page.getByRole("button", { name, exact: true }).last().boundingBox())!;
    expect(overlaps(bar, box), `${name} overlaps the selection toolbar`).toBe(false);
  }
  const viewport = page.viewportSize()!;
  expect(bar.x).toBeGreaterThanOrEqual(0);
  expect(bar.x + bar.width).toBeLessThanOrEqual(viewport.width);
  await page.screenshot({ path: testInfo.outputPath("selection-toolbar.png") });
});

test("typed-card tools are reachable without hover", async ({ page }) => {
  await page.goto("/");
  await pasteText(page, "https://example.com/reachable");
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  const shell = page.locator("[data-note-id]");
  await shell.getByRole("group").focus();
  const select = shell.getByRole("button", { name: "Select card" });
  await expect(select).toHaveCSS("opacity", "1");
  await select.click();
  await expect(page.getByRole("toolbar", { name: "1 selected cards" })).toBeVisible();
});

test("pastes in one event turn do not reuse stale card positions", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    for (const text of ["rapid first", "rapid second", "rapid third"]) {
      const data = new DataTransfer();
      data.setData("text/plain", text);
      window.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
      );
    }
  });
  await expect(page.locator("[data-note-id]")).toHaveCount(3);
  const rects = await cardRects(page);
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) expect(overlaps(rects[i], rects[j])).toBe(false);
  }
});

test("selection color picker escapes the scrolling toolbar and applies color", async ({ page }) => {
  await page.goto("/");
  await openPack(page, [card("color", 80, 180)]);
  await page.locator(".note-shell").focus();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Change selected note colors" }).click();
  const choices = page.getByRole("group", { name: "Note color", exact: true });
  const swatch = choices.getByRole("button").last();
  await expect(choices).toBeVisible();
  // A visible DOM node can still be clipped by its scroll container.
  await expect
    .poll(() =>
      swatch.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }),
    )
    .toBe(true);
  await swatch.click();
  await expect(choices).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const request = indexedDB.open("nook-guest-state", 1);
            request.onsuccess = () => {
              const db = request.result;
              const tx = db.transaction("state");
              const read = tx.objectStore("state").get("notes");
              tx.oncomplete = () => {
                resolve(read.result?.notes[0]?.color);
                db.close();
              };
            };
          }),
      ),
    )
    .toBe("mint");
  await page.reload();
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
});

test("opening a note shows its existing editor immediately and saves edits", async ({ page }) => {
  await page.goto("/");
  await openPack(page, [card("edit-existing", 180, 180)]);
  await page.getByRole("heading", { name: "Card edit-existing", exact: true }).dblclick();
  const editor = page.getByRole("dialog", { name: "Edit note" });
  await expect(editor).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Card edit-existing");
  await page.getByRole("textbox", { name: "Note title" }).fill("Edited existing card");
  await page.locator(".tiptap").fill("Still the same card.");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Edited existing card", exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
});

test("double-clicking a note edits it without creating a second card", async ({ page }) => {
  await page.goto("/");
  await openPack(page, [card("double-edit", 180, 180)]);
  const shell = page.locator("[data-note-id]");
  const box = (await shell.boundingBox())!;
  await page.mouse.dblclick(box.x + 100, box.y + 85);
  await expect(page.getByRole("dialog", { name: "Edit note" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Card double-edit");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(shell).toHaveCount(1);
});

test("double-clicking empty canvas still creates exactly one editable note", async ({ page }) => {
  await page.goto("/");
  await page.mouse.dblclick(40, 220);
  await expect(page.getByRole("dialog", { name: "Edit note" })).toBeVisible();
  await page.getByRole("textbox", { name: "Note title" }).fill("Created on empty canvas");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
});

test("touch tapping a note opens its existing editor", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "touch input is covered by the mobile project");
  await page.goto("/");
  await openPack(page, [card("touch-edit", 50, 180)]);
  await page.getByRole("heading", { name: "Card touch-edit", exact: true }).tap();
  await expect(page.getByRole("textbox", { name: "Note title" })).toHaveValue("Card touch-edit");
  await expect(page.locator("[data-note-id]")).toHaveCount(1);
});

test("double-clicking a typed card cannot create a blank note", async ({ page }) => {
  await page.goto("/");
  await pasteText(page, "https://example.com/card-open-regression");
  const shell = page.locator("[data-note-id]");
  await expect(shell).toHaveCount(1);
  const box = (await shell.boundingBox())!;
  await page.mouse.dblclick(box.x + 30, box.y + 25);
  await expect(page.getByRole("dialog", { name: "Edit note" })).toHaveCount(0);
  await expect(shell).toHaveCount(1);
});
