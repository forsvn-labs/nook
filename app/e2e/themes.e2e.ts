import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { readdirSync } from "node:fs";
import { themeBoard } from "./theme-board";

async function snapshot(page: Page) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "download", exact: true }).click();
  const { notes, viewport, groups, board } = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  return { data: JSON.stringify({ notes, viewport, groups }), themeId: board.themeId };
}

async function glyphs(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument");
  for (const role of ["body", "display", "mono"]) {
    const family = await page.evaluate(async (role) => {
      const probe = document.createElement("div");
      probe.textContent =
        "ĐđĂăÂâÊêÔôƠơƯưĨĩŨũÀÁÃÈÉÌÍÒÓÕÙÚÝàáãèéìíòóõùúý" +
        Array.from({ length: 90 }, (_, i) => String.fromCharCode(0x1ea0 + i)).join("");
      probe.id = "glyphs";
      probe.style.cssText = `position:fixed;top:0;font:700 20px var(--font-${role})`;
      document.body.append(probe);
      const name = getComputedStyle(probe).fontFamily.split(",")[0].replaceAll('"', "");
      await document.fonts.load(`700 20px "${name}"`, probe.textContent);
      return name;
    }, role);
    const { nodeId } = await client.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: "#glyphs",
    });
    const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId });
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts) {
      expect(font.isCustomFont).toBe(true);
      expect(font.familyName).toContain(family);
    }
    await page.locator("#glyphs").evaluate((el) => el.remove());
  }
  await client.detach();
}

test("guest board gets font rules with the cached app styles", async ({ page }) => {
  const styles: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "stylesheet") styles.push(new URL(request.url()).pathname);
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "squishy-toy-box");
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() =>
    [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family),
  );
  expect(fonts).toEqual(expect.arrayContaining(["Baloo 2", "Nunito"]));
  expect(styles).not.toContain("/fonts.css");
});

test("unpinned boards follow system changes; sound starts off", async ({
  page,
  isMobile,
}, info) => {
  const width = isMobile ? 390 : 1440;
  await page.setViewportSize({ width, height: isMobile ? 844 : 900 });
  await page.goto("/");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    const id = colorScheme === "light" ? "squishy-toy-box" : "night-pond";
    await expect(page.locator("html")).toHaveAttribute("data-theme", id);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath(`${width}-${id}-empty.png`), scale: "css" });
  }
  await page.getByRole("button", { name: "Board theme", exact: true }).click();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Follow system" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

// One isolated board per theme. Adding a directory gets its own project cases.
for (const { name: id } of readdirSync("src/themes", { withFileTypes: true }).filter((entry) =>
  entry.isDirectory(),
)) {
  test(`${id}: preserves every byte, previews 14 types and respects motion`, async ({
    page,
    isMobile,
  }, info) => {
    const width = isMobile ? 390 : 1440;
    await page.setViewportSize({ width, height: isMobile ? 844 : 900 });
    // The provider owns the iframe contents. Keep this test local and deterministic.
    await page.route("https://www.youtube-nocookie.com/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `<style>body { margin:0; background:#ff9984 }</style>${Buffer.from(
          themeBoard()
            .notes.find((note) => note.id === "image")!
            .blob!.dataUrl.split(",")[1],
          "base64",
        ).toString()}`,
      }),
    );
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const root = page.locator("html");
    const picker = page.getByRole("button", { name: "Board theme", exact: true });
    const shot = async (name: string) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: info.outputPath(`${width}-${name}.png`), scale: "css" });
    };
    const initial = id === "squishy-toy-box" ? "night-pond" : "squishy-toy-box";
    const board = themeBoard(isMobile ? 0.62 : 1);
    await page
      .getByLabel("Open a Nook file", { exact: true })
      .first()
      .setInputFiles({
        name: "sample.nook.json",
        mimeType: "application/json",
        buffer: Buffer.from(
          JSON.stringify({ ...board, board: { name: "Test", themeId: initial } }),
        ),
      });
    await expect(page.locator("[data-note-id]")).toHaveCount(14);
    await expect(root).toHaveAttribute("data-theme", initial);
    const before = await snapshot(page);
    await picker.click();
    await shot("picker");
    await page.locator(`[data-choice="${id}"]`).click();
    await expect(root).toHaveAttribute("data-theme", id);
    expect(await snapshot(page)).toEqual({ ...before, themeId: id });
    await page.reload();
    await expect(root).toHaveAttribute("data-theme", id);
    await expect(page.locator("[data-item]")).toHaveCount(14);
    await expect
      .poll(() =>
        page.locator("[data-item]").evaluateAll((tiles) =>
          tiles.map((tile) => {
            const face = tile.querySelector(".sticky-note, .canvas-card-face");
            const image = face?.querySelector("img");
            return [
              tile.getAttribute("data-item"),
              !!face?.getBoundingClientRect().height,
              image ? image.naturalWidth > 0 : face?.textContent,
            ];
          }),
        ),
      )
      .toEqual(
        board.notes.map((n) => [
          n.id,
          true,
          ["gif", "image"].includes(n.id) ? true : expect.stringContaining(n.title),
        ]),
      );
    await expect(page.locator('[data-item="voice"] svg[data-wave]')).toBeVisible();
    await expect(page.locator('[data-item="file"] canvas')).toBeVisible();
    await expect(page.locator('[data-item="color"] [data-swatch]')).toHaveCSS(
      "background-color",
      "rgb(255, 158, 188)",
    );
    await glyphs(page);
    await shot(id);
    // One click on the mark plays. A click on the picture selects the card.
    const poster = page.getByRole("button", { name: "Play Last train to Peach Bay" });
    await poster.locator(".tabler-icon-player-play-filled").click();
    await expect(page.getByRole("dialog").locator("iframe")).toBeVisible();
    await shot(`${id}-open`);
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.evaluate(() => {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData("text/uri-list", "https://example.org/");
      window.dispatchEvent(new DragEvent("dragenter", { dataTransfer }));
    });
    await expect(page.locator(".canvas-drop-panel")).toBeVisible();
    await shot(`${id}-drop`);
    await page.evaluate(() => window.dispatchEvent(new DragEvent("dragleave")));
    if (isMobile) {
      await page.getByRole("button", { name: "Add", exact: true }).click();
      await shot(`${id}-add`);
      await page.getByRole("button", { name: "Close", exact: true }).click();
    }
    const motion = await page.locator('[data-item="video"]').evaluate((child) => {
      const shell = child.closest(".canvas-card-shell")!;
      shell.classList.add("is-live-dragging");
      child.classList.add("note-pop-in");
      const names = [
        getComputedStyle(child).animationName,
        getComputedStyle(child, "::after").animationName,
        getComputedStyle(shell.querySelector(".canvas-card-face")!).animationName,
      ];
      shell.classList.remove("is-live-dragging");
      child.classList.remove("note-pop-in");
      return names;
    });
    expect(motion).toEqual(["none", "none", "none"]);
    await picker.click();
    await page.getByRole("button", { name: "Follow system" }).click();
    await expect(root).toHaveAttribute("data-theme", "squishy-toy-box");
  });
}

test("only new drops animate after reduced motion is turned off", async ({
  page,
  isMobile,
}, info) => {
  test.skip(isMobile, "desktop pointer drag");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const board = themeBoard();
  await page
    .getByLabel("Open a Nook file", { exact: true })
    .first()
    .setInputFiles({
      name: "drag.nook.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          ...board,
          notes: board.notes.filter((n) => n.id === "short" || n.id === "rich"),
        }),
      ),
    });
  const card = page.locator('.canvas-card-shell:has([data-item="short"])');
  await expect(card).toBeVisible();
  const drag = async (target = card) => {
    const box = (await target.boundingBox())!;
    await page.mouse.move(box.x + 60, box.y + 70);
    await page.mouse.down();
    await page.mouse.move(box.x + 280, box.y + 70, { steps: 4 });
    await expect(target).toHaveClass(/is-live-dragging/);
    await page.mouse.up();
    await expect(target).not.toHaveClass(/is-live-dragging/);
  };
  // Freeze landing frames for inspection without racing a 320 ms animation.
  await page.addStyleTag({
    content:
      ".canvas-card-shell *, .canvas-card-shell *::after { animation-play-state: paused !important }",
  });
  const frames = (target = card) =>
    target.evaluate((el) =>
      el
        .getAnimations({ subtree: true })
        .filter((a) => a instanceof CSSAnimation)
        .map((a) => a.animationName),
    );
  // Leave the short note underneath so the first animated drop also changes DOM order.
  const top = page.locator('.canvas-card-shell:has([data-item="rich"])');
  await drag(top);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await frames(top)).toEqual([]);
  for (const [colorScheme, landing] of [
    ["light", "toy-land"],
    ["dark", "pond-ring"],
  ] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator("html")).toHaveClass(new RegExp(colorScheme));
    await drag();
    expect(await frames()).toContain(landing);
    await card.evaluate((el) =>
      el.getAnimations({ subtree: true }).forEach((a) => {
        if (a instanceof CSSAnimation) a.currentTime = 100;
      }),
    );
    await page.mouse.move(10, 10);
    await page.screenshot({ path: info.outputPath(`1440-${landing}.png`) });
    await card.evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => a.finish()));
    await expect.poll(frames).toEqual([]);
  }
});

test("200-item board skips distant previews and drops effects at low zoom", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop stress fixture");
  await page.addInitScript(() =>
    localStorage.setItem(
      "nook_guest_notes",
      JSON.stringify(
        Array.from({ length: 200 }, (_, i) => ({
          _id: `card${i}`,
          boardId: "guest-board",
          userId: "guest",
          title: `Note ${i}`,
          color: "pink",
          x: (i % 20) * 260,
          y: Math.floor(i / 20) * 260,
          width: 240,
          height: 240,
          zIndex: i + 1,
          _creationTime: 1,
          trashed: false,
        })),
      ),
    ),
  );
  await page.goto("/");
  await expect(page.locator(".canvas-card-shell")).toHaveCount(200);
  const visible = page.locator(".sticky-note");
  await expect.poll(() => visible.count()).toBeGreaterThan(0);
  expect(await visible.count()).toBeLessThan(100);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.getByLabel("Reset zoom to 100%").click();
    // Measure browser work only; Playwright actionability and trace I/O aren't frame time.
    const elapsed = await page.getByLabel("Fit cards to view").evaluate((button) => {
      const start = performance.now();
      if (button instanceof HTMLElement) button.click();
      return new Promise<number>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => resolve(performance.now() - start)),
        ),
      );
    });
    await expect(page.locator(".canvas-container")).toHaveAttribute("data-low-zoom", "");
    await expect(visible.first()).toHaveCSS("box-shadow", "none");
    console.log(`${colorScheme}: 200 cards, fit and paint ${Math.round(elapsed)} ms`);
    expect(elapsed).toBeLessThan(2000);
  }
});

test.describe("first visit", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("asks for a look once; closing keeps the system theme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: "Board theme" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("You can change it any time with the palette button.");
    // The selected check mark must not turn the text button into a round icon key.
    const follow = dialog.getByRole("button", { name: "Follow system" });
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    expect((await follow.boundingBox())!.width).toBeGreaterThan(120);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "squishy-toy-box");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "squishy-toy-box");
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: "Board theme", exact: true }).click();
    await expect(dialog).toContainText("Pick a look for this board.");
  });

  test("a first pick pins the board and is not asked again", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: "Board theme" });
    await dialog.getByRole("button", { name: "Night Pond" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night-pond");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night-pond");
    await expect(dialog).toBeHidden();
  });
});
