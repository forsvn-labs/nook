import { expect, test } from "bun:test";

const css = await Bun.file(new URL("../themes/board.css", import.meta.url)).text();
const compact = css.replace(/\s+/g, " ");

test("task checkboxes override theme bullet masks", () => {
  expect(css).toMatch(/li\[data-type="taskItem"\]::before\s*\{[^}]*mask:\s*none;/);
});

test("checked task text strikes through both paragraph layouts", () => {
  expect(compact).toContain('li[data-type="taskItem"][data-checked="true"] > p,');
  expect(compact).toContain(
    'li[data-type="taskItem"][data-checked="true"] > div > p { text-decoration: line-through;',
  );
});
