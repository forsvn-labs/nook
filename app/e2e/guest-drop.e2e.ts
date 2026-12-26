import { test, expect, type Page } from "@playwright/test";

async function drop(page: Page, prefix: string, count: number) {
  await page.locator(".canvas-grid").evaluate(
    (canvas, { prefix, count }) => {
      const dataTransfer = new DataTransfer();
      for (let i = 0; i < count; i++) {
        const name = prefix + i;
        dataTransfer.items.add(new File([name + "\nBody"], name + ".txt", { type: "text/plain" }));
      }
      canvas.dispatchEvent(
        new DragEvent("drop", {
          bubbles: true,
          cancelable: true,
          dataTransfer,
          clientX: 300,
          clientY: 300,
        }),
      );
    },
    { prefix, count },
  );
}

test("50 text files save in one board write and undo as one drop", async ({ page }) => {
  await page.goto("/");
  const writes = await page.evaluateHandle(() => {
    const counts = { writes: 0 };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === "notes" && value.notes.length) counts.writes++;
      return put.call(this, value, key);
    };
    return counts;
  });
  await drop(page, "Note ", 50);
  await expect(page.getByText("Added 50 cards.", { exact: true })).toBeAttached();
  expect(await writes.jsonValue()).toEqual({ writes: 1 });
  const cards = page.locator("[data-note-id]");
  await expect(cards).toHaveCount(50);
  await page.keyboard.press("Control+z");
  await expect(cards).toHaveCount(0);
  await page.keyboard.press("Control+Shift+z");
  await expect(cards).toHaveCount(50);
  await page.reload();
  await expect(cards).toHaveCount(50);
});

test("overlapping text drops in two tabs keep the first files that fit after reload", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await Promise.all([page.goto("/"), other.goto("/")]);
  await Promise.all([drop(page, "Left ", 30), drop(other, "Right ", 30)]);
  const cards = page.locator("[data-note-id]");
  await expect(cards).toHaveCount(50);
  await expect(other.locator("[data-note-id]")).toHaveCount(50);
  const limited = page.getByText("this board's pretty full.", { exact: true });
  const otherLimited = other.getByText("this board's pretty full.", { exact: true });
  await expect.poll(async () => (await limited.count()) + (await otherLimited.count())).toBe(1);
  const loser = (await limited.count()) ? page : other;
  await loser.getByRole("button", { name: "got it" }).click();
  await loser.keyboard.press("Control+z");
  await expect(cards).toHaveCount(30);
  await loser.keyboard.press("Control+Shift+z");
  await expect(cards).toHaveCount(50);
  await page.reload();
  await expect(cards).toHaveCount(50);
  const first = loser === page ? "Right " : "Left ";
  const second = loser === page ? "Left " : "Right ";
  for (const [i, title] of [
    [0, first + 0],
    [29, first + 29],
    [30, second + 0],
    [49, second + 19],
  ] as const)
    await expect(cards.nth(i)).toContainText(title);
  expect(
    await cards.evaluateAll(
      (nodes) => new Set(nodes.map((n) => (n as HTMLElement).style.zIndex)).size,
    ),
  ).toBe(50);
});

test("a quota error on one dropped note keeps earlier and later successes", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === "notes" && value.notes.some((n) => n.fileName === "Note 1.txt"))
        throw new DOMException("Full", "QuotaExceededError");
      return put.call(this, value, key);
    };
  });
  await drop(page, "Note ", 3);
  await expect(page.getByText("Something didn't save. Try again.")).toBeVisible();
  await expect(page.getByText("Added 2 cards.", { exact: true })).toBeAttached();
  const cards = page.locator("[data-note-id]");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("Note 0");
  await expect(cards.last()).toContainText("Note 2");
  await page.keyboard.press("Control+z");
  await expect(cards).toHaveCount(0);
});
