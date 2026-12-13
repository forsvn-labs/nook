import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { themeBoard } from "./theme-board";

async function snapshot(page: Page) {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "download", exact: true }).click();
  const { notes, viewport, groups, board } = JSON.parse(await readFile(await (await download).path(), "utf8"));
  return { data: JSON.stringify({ notes, viewport, groups }), themeId: board.themeId };
}

async function glyphs(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument");
  for (const role of ["body", "display", "mono"]) {
    const family = await page.evaluate(async role => {
      const probe = document.createElement("div");
      probe.textContent = "ĐđĂăÂâÊêÔôƠơƯưĨĩŨũÀÁÃÈÉÌÍÒÓÕÙÚÝàáãèéìíòóõùúý" +
        Array.from({length: 90}, (_, i) => String.fromCharCode(0x1ea0 + i)).join("");
      probe.id = "glyphs";
      probe.style.cssText = `position:fixed;top:0;font:700 20px var(--font-${role})`;
      document.body.append(probe);
      const name = getComputedStyle(probe).fontFamily.split(",")[0].replaceAll('"', "");
      await document.fonts.load(`700 20px "${name}"`, probe.textContent);
      return name;
    }, role);
    const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#glyphs" });
    const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId });
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts) {
      expect(font.isCustomFont).toBe(true);
      expect(font.familyName).toContain(family);
    }
    await page.locator("#glyphs").evaluate(el => el.remove());
  }
  await client.detach();
}

test("theme picker preserves every card and byte, previews 14 types and respects motion", async ({ page, isMobile }, info) => {
  const width = isMobile ? 390 : 1440;
  await page.setViewportSize({ width, height: isMobile ? 844 : 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const root = page.locator("html");
  const picker = page.getByRole("button", { name: "Board theme", exact: true });
  const shot = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath(`${width}-${name}.png`), scale: "css" });
  };
  await expect(root).toHaveAttribute("data-theme", "squishy-toy-box");
  await shot("empty");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "night-pond");
  await shot("empty-dark");
  const board = themeBoard(isMobile ? 0.62 : 1);
  await page.getByLabel("Open a Nook file", {exact:true}).first().setInputFiles({
    name:"sample.nook.json", mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({...board, board:{name:"Test",themeId:"squishy-toy-box"}})),
  });
  await expect(page.locator("[data-note-id]")).toHaveCount(14);
  await expect(root).toHaveAttribute("data-theme", "squishy-toy-box");
  const before = await snapshot(page);
  await picker.click();
  const ids = await page.locator("[data-choice]").evaluateAll(elements => elements.map(el => el.getAttribute("data-choice")!));
  expect(ids).toContain("night-pond");
  expect(ids).toContain("squishy-toy-box");
  await shot("picker");
  for (const id of ids) {
    await page.locator(`[data-choice="${id}"]`).click();
    await expect(root).toHaveAttribute("data-theme", id);
    expect(await snapshot(page)).toEqual({ ...before, themeId:id });
    await page.reload();
    await expect(root).toHaveAttribute("data-theme", id);
    await expect(page.locator("[data-item]")).toHaveCount(14);
    for (const note of board.notes) {
      const tile = page.locator(`[data-item="${note.id}"]`);
      await expect(tile).toHaveCount(1);
      const preview = tile.locator(".sticky-note, .canvas-card-face");
      await expect(preview).toBeVisible();
      if (["gif","image"].includes(note.id)) await expect.poll(() => preview.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      else await expect(preview).toContainText(note.title);
    }
    await expect(page.locator('[data-item="voice"] svg[data-wave]')).toBeVisible();
    await expect(page.locator('[data-item="file"] canvas')).toBeVisible();
    await expect(page.locator('[data-item="color"] [data-swatch]')).toHaveCSS("background-color", "rgb(255, 158, 188)");
    await glyphs(page);
    await shot(id);
    await page.getByRole("button", { name:"Play Last train to Peach Bay" }).click();
    await expect(page.getByRole("dialog").locator("iframe")).toBeVisible();
    await page.keyboard.press("Escape");
    const motion = await page.locator(".canvas-card-shell").first().evaluate(shell => {
      shell.classList.add("is-live-dragging");
      const child = shell.firstElementChild!;
      child.classList.add("note-pop-in");
      const names = [getComputedStyle(child).animationName, getComputedStyle(child, "::after").animationName,
        getComputedStyle(shell.querySelector(".canvas-card-face")!).animationName];
      shell.classList.remove("is-live-dragging");
      child.classList.remove("note-pop-in");
      return names;
    });
    expect(motion).toEqual(["none","none","none"]);
    await picker.click();
  }
  await page.getByRole("button", {name:"Follow system"}).click();
  await expect(root).toHaveAttribute("data-theme","night-pond");
  await page.emulateMedia({colorScheme:"light"});
  await expect(root).toHaveAttribute("data-theme","squishy-toy-box");
});

test("200-item board skips distant previews and drops effects at low zoom", async ({page, isMobile}) => {
  test.skip(isMobile, "desktop stress fixture");
  await page.addInitScript(() => localStorage.setItem("nook_guest_notes", JSON.stringify(
    Array.from({length:200}, (_, i) => ({ _id:`card${i}`, boardId:"guest-board", userId:"guest",
      title:`Note ${i}`, color:"pink", x:(i%20)*260, y:Math.floor(i/20)*260, width:240, height:240, zIndex:i+1,
      _creationTime:1, trashed:false })))));
  await page.goto("/");
  await expect(page.locator(".canvas-card-shell")).toHaveCount(200);
  const visible = page.locator(".sticky-note");
  await expect.poll(() => visible.count()).toBeGreaterThan(0);
  expect(await visible.count()).toBeLessThan(100);
  for (const colorScheme of ["light","dark"] as const) {
    await page.emulateMedia({colorScheme});
    await page.getByLabel("Reset zoom to 100%").click();
    const start = await page.evaluate(() => performance.now());
    await page.getByLabel("Fit cards to view").click();
    await expect(page.locator(".canvas-container")).toHaveAttribute("data-low-zoom", "");
    await expect(visible.first()).toHaveCSS("box-shadow","none");
    const elapsed = await page.evaluate(() => new Promise<number>(resolve => requestAnimationFrame(() => resolve(performance.now())))) - start;
    console.log(`${colorScheme}: 200 cards, fit and paint ${Math.round(elapsed)} ms`);
    expect(elapsed).toBeLessThan(2000);
  }
});
