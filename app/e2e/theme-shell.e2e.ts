import { readdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// What every theme shares around its cards: straight selected cards, a toast
// that leaves the selection bar free, one focus frame, and the tab icon.

const ids = readdirSync("src/themes", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

async function open(page: Page, themeId: string) {
  const note = (index: number) => ({
    id: `n${index}`,
    title: `Card ${index}`,
    content: "<p>Bring the mangoes</p>",
    color: "yellow",
    x: 60 + (index % 4) * 280,
    y: 150 + Math.floor(index / 4) * 230,
    width: 220,
    height: 180,
    zIndex: 1,
    createdAt: index + 1,
    fields: {},
  });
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
          board: { name: "Shell", themeId },
          viewport: { panX: 0, panY: 0, zoom: 1 },
          groups: [],
          notes: Array.from({ length: 8 }, (_, index) => note(index)),
        }),
      ),
    });
  await expect(page.locator("html")).toHaveAttribute("data-theme", themeId);
  await expect(page.locator("[data-note-id]")).toHaveCount(8);
}

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, "Uses a mouse and a keyboard");
});

for (const id of ids) {
  test(`${id}: selected cards sit straight inside one frame`, async ({ page }) => {
    await open(page, id);
    await page.locator("[data-note-id]").first().click();
    await page.keyboard.press("ControlOrMeta+a");
    await expect(page.getByRole("toolbar", { name: "8 selected cards" })).toBeVisible();
    await expect
      .poll(() =>
        page.locator("[data-note-id]").evaluateAll((shells) =>
          shells.flatMap((shell) =>
            [...shell.querySelectorAll("[data-item], .sticky-note")]
              .map((node) => {
                const style = getComputedStyle(node);
                const matrix = new DOMMatrix(style.transform);
                return [parseFloat(style.rotate) || 0, matrix.b, matrix.a - 1];
              })
              .filter((turn) => turn.some((value) => Math.abs(value) > 0.001)),
          ),
        ),
      )
      .toEqual([]);
  });
}

for (const id of ids) {
  test(`${id}: every note shows its whole title, also when selected`, async ({ page }) => {
    await open(page, id);
    await page.mouse.move(5, 500);
    // A rounded edge that cuts the text also takes it out of hit testing.
    const hidden = () =>
      page.locator("[data-note-id]").evaluateAll((shells) =>
        shells.flatMap((shell) => {
          const title = shell.querySelector("h3");
          if (!title) return ["no title"];
          const node = document.createTreeWalker(title, NodeFilter.SHOW_TEXT).nextNode();
          const length = node?.textContent?.length;
          if (!node || !length) return ["no text"];
          // Notes tilt by a random angle, so press the letters, not the corners of the line.
          const hits = [0, length - 1].map((at) => {
            const letter = document.createRange();
            letter.setStart(node, at);
            letter.setEnd(node, at + 1);
            const box = letter.getBoundingClientRect();
            return title.contains(
              document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
            );
          });
          let opacity = 1;
          for (let at: Element | null = title; at && at !== shell; at = at.parentElement)
            opacity *= Number(getComputedStyle(at).opacity);
          return hits.every(Boolean) && opacity > 0.9
            ? []
            : [`${title.textContent}: ${hits.join()} ${opacity}`];
        }),
      );
    await expect.poll(hidden).toEqual([]);
    await page.getByRole("region", { name: "Cards canvas" }).focus();
    await page.keyboard.press("ControlOrMeta+a");
    await expect(page.getByRole("toolbar", { name: "8 selected cards" })).toBeVisible();
    await expect.poll(hidden).toEqual([]);
  });
}

test("the tab shows the board theme's icon", async ({ page }) => {
  const icons = () =>
    page
      .locator('link[rel="icon"]')
      .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")))]);
  await open(page, "night-pond");
  expect(await icons()).toEqual(["/icon-night-pond.png"]);
  const file = await page.request.get("/icon-night-pond.png");
  expect(file.headers()["content-type"]).toContain("image/png");
  await page.goto("/terms");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await icons()).toContain("/favicon-32x32.png");
});

test("the undo toast leaves the selection bar free", async ({ page }) => {
  await open(page, "squishy-toy-box");
  await page.locator("[data-note-id]").first().click();
  await page.keyboard.press("Delete");
  const toasts = page.locator("[data-sonner-toast]");
  await expect(toasts.filter({ hasText: "Undo" })).toBeVisible();
  await page.locator("[data-note-id]").first().click();
  const bar = page.getByRole("toolbar", { name: "1 selected card" });
  await expect(bar).toBeVisible();
  await expect
    .poll(async () => {
      const low = await toasts.evaluateAll((all) =>
        Math.max(...all.map((toast) => toast.getBoundingClientRect().bottom)),
      );
      return ((await bar.boundingBox())?.y ?? 0) - low;
    })
    .toBeGreaterThan(0);
});

test("a focused editor has no ring around its text", async ({ page }) => {
  await open(page, "salon-wall");
  await page.locator("[data-note-id]").first().dblclick();
  const text = page.locator(".note-editor .tiptap");
  await text.focus();
  await expect(text).toBeFocused();
  expect(await text.evaluate((node) => getComputedStyle(node).boxShadow)).toBe("none");
});
