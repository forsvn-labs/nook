import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["127.0.0.1", "localhost"].includes(url.hostname) ||
      ["blob:", "data:"].includes(url.protocol)
      ? route.continue()
      : route.abort("blockedbyclient");
  });
});

async function dispatchPaste(page: Page, text: string, selector?: string) {
  await page.evaluate(
    ({ value, targetSelector }) => {
      const target: EventTarget = targetSelector
        ? (document.querySelector(targetSelector) ?? window)
        : window;
      const dt = new DataTransfer();
      dt.setData("text/plain", value);
      const data = dt.getData("text/plain")
        ? dt
        : {
            files: [],
            items: [],
            types: ["text/plain"],
            getData: (type: string) => (type === "text/plain" ? value : ""),
          };
      const clip = new ClipboardEvent("paste", {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
      });
      if (clip.clipboardData?.getData("text/plain")) {
        target.dispatchEvent(clip);
        return;
      }
      const fallback = new Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(fallback, "clipboardData", { value: data });
      target.dispatchEvent(fallback);
    },
    { value: text, targetSelector: selector ?? null },
  );
}

async function dispatchMarkdownDrop(page: Page, name: string, content: string) {
  await page.evaluate(
    ({ fileName, fileContent }) => {
      const file = new File([fileContent], fileName, { type: "text/markdown" });
      const dt = new DataTransfer();
      dt.items.add(file);
      const data = dt.files.length
        ? dt
        : {
            files: [file],
            items: [{ kind: "file", type: "text/markdown", getAsFile: () => file }],
            types: ["Files"],
            getData: () => "",
          };
      const drop = new DragEvent("drop", {
        dataTransfer: dt,
        bubbles: true,
        cancelable: true,
      });
      if (drop.dataTransfer?.files?.length) {
        window.dispatchEvent(drop);
        return;
      }
      const fallback = new Event("drop", { bubbles: true, cancelable: true });
      Object.defineProperty(fallback, "dataTransfer", { value: data });
      window.dispatchEvent(fallback);
    },
    { fileName: name, fileContent: content },
  );
}

test("pasted Markdown renders as a rich card, opens with tables & task lists, and survives reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Cards canvas" })).toBeVisible();

  const markdown = [
    "# Release **Checklist**",
    "",
    "Run `bun test` and remove ~~legacy~~ helpers.",
    "",
    "- [x] Ship GFM parser",
    "- [ ] Verify dark themes",
    "",
    "```ts",
    "const label = '**not bold**';",
    "  const nested = '# not heading';",
    "```",
    "",
    "> Keep cards readable.",
    "",
    "| Check | Result |",
    "| --- | --- |",
    "| Unit | Pass |",
  ].join("\n");

  await dispatchPaste(page, markdown);

  const card = page.locator('[data-item="rich"]').first();
  await expect(card).toBeVisible();
  await expect(card.locator("h3")).toHaveText("Release Checklist");

  const rich = card.locator(".note-rich");
  await expect(rich.locator("pre > code")).toContainText("const label = '**not bold**';");
  await expect(rich.locator('ul[data-type="taskList"] li[data-checked="true"]')).toContainText(
    "Ship GFM parser",
  );
  await expect(rich.locator('ul[data-type="taskList"] li[data-checked="false"]')).toContainText(
    "Verify dark themes",
  );
  await expect(rich.locator("table th").first()).toHaveText("Check");
  await expect(rich.locator("table td").last()).toHaveText("Pass");
  await expect(rich.locator("del")).toHaveText("legacy");
  await expect(rich.locator("blockquote")).toContainText("Keep cards readable.");

  // Check styling in dark theme (night-pond), including variant 1
  await page.getByRole("button", { name: "Board theme", exact: true }).click();
  await page.locator('[data-choice="night-pond"]').click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night-pond");
  await expect(rich.locator('ul[data-type="taskList"]')).toHaveCSS("list-style-type", "none");
  for (const variant of ["0", "1", "2", "3"]) {
    await card.evaluate((el, v) => el.setAttribute("data-variant", v), variant);
    await expect(rich.locator("pre > code")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }

  // Open in editor, verify table/code/task list render inside Tiptap, save, reload
  await card.dblclick();
  const dialog = page.getByRole("dialog", { name: "Edit note" });
  await expect(dialog).toBeVisible();
  const editor = dialog.locator(".tiptap");
  await expect(editor.locator("pre code")).toContainText("const label = '**not bold**';");
  await expect(editor.locator('ul[data-type="taskList"] li[data-checked]')).toHaveCount(2);
  await expect(editor.getByRole("checkbox", { name: /Ship GFM parser/ })).toBeChecked();
  await expect(editor.getByRole("checkbox", { name: /Verify dark themes/ })).not.toBeChecked();
  await expect(editor.locator("table th").first()).toContainText("Check");
  await expect(editor.locator("table td").last()).toContainText("Pass");

  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  await page.reload();
  const reloadedRich = page.locator('[data-item="rich"] .note-rich').first();
  await expect(reloadedRich.locator("table td").last()).toHaveText("Pass");
  await expect(reloadedRich.locator("pre > code")).toContainText("const label = '**not bold**';");
  expect(errors).toEqual([]);
});

test("dropping a .md file with frontmatter and code creates a rich note card", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Cards canvas" })).toBeVisible();

  const mdContent = [
    "---",
    "title: Frontmatter Title",
    "tags:",
    "  - notes",
    "---",
    "",
    "# Field Guide",
    "",
    "```js",
    "const x = 42;",
    "```",
    "",
    "- [x] Ready",
  ].join("\n");

  await dispatchMarkdownDrop(page, "field-guide.md", mdContent);

  const card = page.locator('[data-item="rich"]').first();
  await expect(card).toBeVisible();
  await expect(card.locator("h3")).toHaveText("Field Guide");
  const rich = card.locator(".note-rich");
  await expect(rich).not.toContainText("Frontmatter Title");
  await expect(rich.locator("pre > code")).toContainText("const x = 42;");
  await expect(rich.locator('ul[data-type="taskList"] li[data-checked="true"]')).toContainText(
    "Ready",
  );
});

test("pasting Markdown inside the open Tiptap note editor formats rich content", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");

  if (isMobile) {
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: "Write a note", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Add note", exact: true }).click();
  }

  const dialog = page.getByRole("dialog", { name: "Edit note" });
  await expect(dialog).toBeVisible();

  const editor = dialog.locator(".tiptap");
  await editor.click();

  const pastedMarkdown = [
    "## Pasted Heading",
    "",
    "With **strong** and ~~struck~~ text.",
    "",
    "- [x] First item",
    "- [ ] Second item",
    "",
    "| Col A | Col B |",
    "| --- | --- |",
    "| 1 | 2 |",
  ].join("\n");

  await dispatchPaste(page, pastedMarkdown, ".tiptap");

  await expect(editor.locator("h2")).toHaveText("Pasted Heading");
  await expect(editor.locator("strong")).toHaveText("strong");
  await expect(editor.locator("s")).toHaveText("struck");
  await expect(editor.locator('ul[data-type="taskList"] li[data-checked="true"]')).toContainText(
    "First item",
  );
  await expect(editor.locator("table th").first()).toContainText("Col A");
  await expect(editor.locator("table td").last()).toContainText("2");
  await expect(editor).not.toContainText("## Pasted Heading");
});
