import { expect, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import {
  draftFromPasteItem,
  itemFromFile,
  itemFromPlainAndHtml,
  markdownToHtml,
  sanitizeHtml,
} from "../lib/ingest";
import { htmlToMarkdown } from "../lib/utils";
import { notePreviewHtml } from "../components/notes/note-preview";

const table = "| Stage | Count |\n| --- | --- |\n| **Trial** | 40 |";

test("a pipe table pasted on the board becomes a note with cells", () => {
  const result = draftFromPasteItem(itemFromPlainAndHtml(table, null)!);
  expect(result.ok && result.draft.kind).toBe("note");
  expect(result.ok && result.draft.description).toContain("<td><strong>Trial</strong></td>");
});

test("old tables render without changing literal code samples", () => {
  const old = `<p>${table.replaceAll("\n", "<br>")}</p><pre><code>${table}</code></pre>`;
  const html = notePreviewHtml("Notes", old);
  expect(html).toContain("<table>");
  expect(html).toContain(`<pre><code>${table}</code></pre>`);
});

test("Markdown keeps HTML inert and blocks unsafe links and remote images", () => {
  const html = markdownToHtml(
    "**safe** <script>alert(1)</script> [link](javascript:alert) ![alt](https://example.org/a)",
  );
  expect(html).toContain("<strong>safe</strong>");
  expect(html).not.toMatch(/<script|<img|href="javascript:/);
});

propTest(
  "Markdown export preserves table cells and fenced Mermaid source",
  { seed: 1229, maxRuns: 32 },
  property(gen.int(1, 1000), (n) => {
    const source = `${table.replace("40", String(n))}\n\n\`\`\`mermaid\nflowchart LR\n  A["Tea<br/>**${n}**"] --> B\n\`\`\``;
    expect(htmlToMarkdown(sanitizeHtml(markdownToHtml(source))), "round trip").toBe(source);
  }),
);

test("both saved forms of the old Mermaid fence recover the original lines", () => {
  for (const legacy of [
    "<pre><code>mermaid<p></p>\n<p>flowchart LR</p>\n<p>  A --&gt; B</p>\n</code></pre>",
    "<pre><code>mermaid</code></pre><p></p><p><code>flowchart LR</code></p><p><code>  A --&gt; B</code></p>",
  ]) {
    const preview = notePreviewHtml("Sketch", legacy + "<p>After</p>");
    expect(preview).toContain('<code class="language-mermaid">flowchart LR\n  A --&gt; B</code>');
    expect(preview).toEndWith("<p>After</p>");
  }
});

test("ordinary inline Markdown is recognized without a heading", () => {
  const result = draftFromPasteItem(itemFromPlainAndHtml("A *quick* note", null)!);
  expect(result.ok && result.draft.description).toContain("<em>quick</em>");
});

test("extra cells in a legacy note are never lost to Markdown table truncation", () => {
  const old = "<p>| A | B |<br>| --- | --- |<br>| first | second | last |</p>";
  expect(notePreviewHtml("Data", old)).toContain("last");
});

test("fence language, empty lines and pipes survive Markdown export", () => {
  const source =
    "| A | B |\n| --- | --- |\n| a \\| b | c |\n\n```js\nlet a = 1;\n\n\nlet b = 2;\n```";
  expect(htmlToMarkdown(markdownToHtml(source))).toBe(source);
});

test("a pasted row with extra cells remains readable", () => {
  expect(markdownToHtml(table + "\n| 1 | 2 | extra |")).toContain("extra");
});

test("standalone Mermaid pastes become fenced code without interpreting label markup", () => {
  for (const source of [
    'flowchart LR\n  A["Ready<br/>**now**"] --> B;',
    "sequenceDiagram\n  Anna->>Bo: Hello",
  ]) {
    const result = draftFromPasteItem(itemFromPlainAndHtml(source, null)!);
    expect(result.ok && result.draft.kind).toBe("note");
    expect(result.ok && htmlToMarkdown(result.draft.description!)).toBe(
      "```mermaid\n" + source + "\n```",
    );
  }
});

test("a fenced HTML example stays literal on board paste", () => {
  const source = "```html\n<div>Example</div>\n```";
  const result = draftFromPasteItem(itemFromPlainAndHtml(source, null)!);
  expect(result.ok && htmlToMarkdown(result.draft.description!)).toBe(source);
});

for (const [source, type] of [
  ['{"active": true}', ""],
  ["https://example.org", "text/markdown; charset=utf-8"],
  ["const total = 40;", "text/markdown"],
] as const) {
  test(`Markdown files keep ${source} in an editable note`, async () => {
    const item = await itemFromFile(new File([source], "sample.md", { type }));
    const result = draftFromPasteItem(item);
    expect(result.ok && result.draft.kind).toBe("note");
    expect(result.ok && result.draft.description).toContain(source);
  });
}

test("Markdown that expands past the note limit keeps the original file", async () => {
  const source = "**word** ".repeat(6000);
  const item = await itemFromFile(new File([source], "long.md", { type: "text/markdown" }));
  const result = draftFromPasteItem(item);
  expect(result.ok && result.draft.kind).toBe("document");
  expect(result.ok && result.draft.blob).toBe(item.blob);
});

propTest(
  "JavaScript template literals preserve spaces and the original source on paste",
  { seed: 1229, maxRuns: 16 },
  property(gen.int(1, 16), (width) => {
    const padding = " ".repeat(width);
    const source = "const name = 'nook'\nconsole.log(`" + padding + "hello" + padding + "`)";
    const item = itemFromPlainAndHtml(source, null)!;
    const result = draftFromPasteItem(item);
    expect(result.ok && result.draft.kind).toBe("data");
    expect(result.ok && result.draft.description).toBe(source);
    expect(result.ok && result.draft.blob).toBe(item.blob);
  }).example([2]),
);

test("inline code in prose and fenced JavaScript still render as Markdown", () => {
  for (const source of [
    "Run `hello` now",
    "using `hello` in a note",
    "using `return` to exit a function",
    "using `x=` and `y=` as prefixes",
    "class `Foo` is useful",
    "class Foo uses `return` to exit",
    "```js\nconst msg = `  hello  `\n```",
  ]) {
    const result = draftFromPasteItem(itemFromPlainAndHtml(source, null)!);
    expect(result.ok && result.draft.kind).toBe("note");
    expect(result.ok && result.draft.description).toContain("<code");
  }
});

for (const source of [
  "console.log(`  hello  `)",
  "function greet() { return `  hello  `; }",
  "// example\nconst name = `  hello  `",
  "// Run `npm i` first\nconst a = `  hi  `",
  'const s = "a`b"; const t = `  x  `;',
  "// See `log`\nconsole.log(`  hello  `)",
  "function greet() { /* `name` */ return `  hello  `; }",
  "class Greeting { name = `  hello  `; }",
  "export default function hello() { return `  hello  `; }",
  'import log from "log"\nlog(1, `  hello  `)',
  'import log from "log"\nlog(`  hello  `)',
  "const html = `<p>  hello  </p>`",
  "const text = `line one\n- line two`",
]) {
  test(`JavaScript template stays source code: ${source}`, () => {
    const result = draftFromPasteItem(itemFromPlainAndHtml(source, null)!);
    expect(result.ok && result.draft.kind).toBe("data");
    expect(result.ok && result.draft.description).toBe(source);
  });
}
