import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { TableKit } from "@tiptap/extension-table";
import {
  draftFromPasteItem,
  guessText,
  itemFromFile,
  itemFromPlainAndHtml,
  kindFromMime,
  looksLikeMarkdown,
  markdownToHtml,
  noteHtmlFromPaste,
  sanitizeHtml,
  stripYamlFrontmatter,
} from "../lib/ingest";
import { htmlToMarkdown, notePreviewText, stripHtml } from "../lib/utils";
import { itemType } from "../themes/items";
import { notePreviewHtml } from "../components/notes/note-preview";
import { NOTE_TOO_LONG_MESSAGE } from "../../shared/note-limits";
import {
  editorHtml,
  handleMarkdownPaste,
  noteParseOptions,
} from "../components/notes/editor-content";
import type { NoteData } from "../lib/note-context";

function makeNote(overrides: Partial<NoteData> = {}): NoteData {
  return {
    _id: "note-1",
    _creationTime: 1,
    boardId: "guest-board",
    userId: "guest",
    title: "Test note",
    description: "",
    x: 0,
    y: 0,
    width: 240,
    height: 240,
    zIndex: 1,
    color: "yellow",
    trashed: false,
    ...overrides,
  };
}

describe("markdownToHtml", () => {
  test("renders H1 through H6 headings", () => {
    const html = markdownToHtml("# H1\n## H2\n### H3\n#### H4\n##### H5\n###### H6");
    for (let level = 1; level <= 6; level++) {
      expect(html).toContain(`<h${level}>H${level}</h${level}>`);
    }
  });

  test("renders paragraphs, bold, italic (star and underscore), strikethrough, and inline code", () => {
    const html = markdownToHtml(
      "Use **bold**, __also bold__, *italic*, _under italic_, ~~gone~~, and `inline_code`.",
    );
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<strong>also bold</strong>");
    expect(html).toContain("<em>italic</em>");
    expect(html).toContain("<em>under italic</em>");
    expect(html).toContain("<del>gone</del>");
    expect(html).toContain("<code>inline_code</code>");
  });

  test("renders fenced code blocks without mangling newlines or inline markers", () => {
    const md = [
      "```ts",
      "const msg = '**not bold** and *not italic*';",
      "  const indented = '# not a heading';",
      "const tag = '<script>alert(1)</script>';",
      "```",
    ].join("\n");
    const html = markdownToHtml(md);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const pre = doc.body.querySelector("pre");
    const code = pre?.querySelector("code");
    expect(pre).not.toBeNull();
    expect(code).not.toBeNull();
    expect(doc.body.querySelector("strong")).toBeNull();
    expect(doc.body.querySelector("em")).toBeNull();
    expect(doc.body.querySelector("h1")).toBeNull();
    expect(doc.body.querySelector("script")).toBeNull();
    expect(code?.textContent).toBe(
      "const msg = '**not bold** and *not italic*';\n  const indented = '# not a heading';\nconst tag = '<script>alert(1)</script>';",
    );
  });

  test("renders indented code blocks", () => {
    const html = markdownToHtml("Intro:\n\n    line one\n      line two");
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.body.querySelector("pre > code")?.textContent).toBe("line one\n  line two");
  });

  test("renders bullet, ordered (including custom start), and nested lists", () => {
    const md = [
      "- alpha",
      "  - nested bullet",
      "  1. nested ordered",
      "- beta",
      "",
      "3. third",
      "4. fourth",
    ].join("\n");
    const html = markdownToHtml(md);
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.body.querySelector("ul > li > ul > li")?.textContent?.trim()).toBe("nested bullet");
    expect(doc.body.querySelector("ul > li > ol > li")?.textContent?.trim()).toBe("nested ordered");
    const ol = doc.body.querySelector(":scope > ol");
    expect(ol?.getAttribute("start")).toBe("3");
  });

  test("emits GFM task lists in Tiptap's exact HTML format (tight, loose, nested, and mixed)", () => {
    const md = [
      "- [x] Done **task**",
      "- [ ] Open task",
      "  - [x] Nested done",
      "- Regular bullet",
    ].join("\n");
    const html = markdownToHtml(md);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const taskList = doc.body.querySelector('ul[data-type="taskList"]');
    expect(taskList).not.toBeNull();
    const items = Array.from(taskList!.querySelectorAll(':scope > li[data-type="taskItem"]'));
    expect(items).toHaveLength(2);
    expect(items[0]?.getAttribute("data-checked")).toBe("true");
    expect(items[0]?.querySelector(":scope > p")?.innerHTML).toBe("Done <strong>task</strong>");
    expect(items[1]?.getAttribute("data-checked")).toBe("false");
    expect(items[1]?.querySelector(":scope > p")?.textContent).toBe("Open task");
    const nested = items[1]?.querySelector(
      ':scope > ul[data-type="taskList"] > li[data-type="taskItem"]',
    );
    expect(nested?.getAttribute("data-checked")).toBe("true");
    expect(nested?.querySelector(":scope > p")?.textContent).toBe("Nested done");
    // No raw <input> leaked into sanitized output
    expect(doc.body.querySelector("input")).toBeNull();
    // Mixed non-task item is placed in its own regular <ul>
    const regularList = doc.body.querySelector("ul:not([data-type])");
    expect(regularList?.textContent?.trim()).toBe("Regular bullet");
  });

  test("keeps ordered task items as numbered markers instead of Tiptap task lists", () => {
    const html = markdownToHtml("1. [x] a\n2. [ ] b");
    expect(html).toBe("<ol>\n<li>[x] a</li>\n<li>[ ] b</li>\n</ol>");
    expect(html).not.toContain('data-type="taskList"');

    const fromZero = markdownToHtml("0. [x] zero\n1. [ ] one");
    expect(fromZero).toBe('<ol start="0">\n<li>[x] zero</li>\n<li>[ ] one</li>\n</ol>');
  });

  test("splits mixed task and plain bullets into separate lists", () => {
    const html = markdownToHtml("- [ ] task\n- plain\n- [x] done\n- [ ] again");
    const doc = new DOMParser().parseFromString(html, "text/html");
    const children = Array.from(doc.body.children);
    expect(children.map((child) => child.tagName)).toEqual(["UL", "UL", "UL"]);
    expect(children[0]?.getAttribute("data-type")).toBe("taskList");
    expect(children[0]?.textContent?.trim()).toBe("task");
    expect(children[1]?.getAttribute("data-type")).toBeNull();
    expect(children[1]?.textContent?.trim()).toBe("plain");
    expect(children[2]?.getAttribute("data-type")).toBe("taskList");
    expect(
      Array.from(children[2]!.querySelectorAll(":scope > li")).map((li) =>
        li.getAttribute("data-checked"),
      ),
    ).toEqual(["true", "false"]);
  });

  test("renders blockquotes, horizontal rules, links, autolinks, and GFM tables", () => {
    const md = [
      "> Quoted **wisdom**",
      "",
      "---",
      "",
      "Visit [Nook](https://nook.forsvn.com) or https://example.com/auto",
      "",
      "| Name | Role |",
      "| --- | --- |",
      "| Ada | Engineer |",
      "| Lin | Designer |",
    ].join("\n");
    const html = markdownToHtml(md);
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.body.querySelector("blockquote strong")?.textContent).toBe("wisdom");
    expect(doc.body.querySelector("hr")).not.toBeNull();
    const links = Array.from(doc.body.querySelectorAll("a"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://nook.forsvn.com",
      "https://example.com/auto",
    ]);
    const ths = Array.from(doc.body.querySelectorAll("thead th")).map((el) => el.textContent);
    const tds = Array.from(doc.body.querySelectorAll("tbody td")).map((el) => el.textContent);
    expect(ths).toEqual(["Name", "Role"]);
    expect(tds).toEqual(["Ada", "Engineer", "Lin", "Designer"]);
  });

  test("strips leading YAML frontmatter without stripping thematic breaks", () => {
    const withFm =
      "---\ntitle: Field Notes\ntags:\n  - travel\n---\n\n# Real Heading\n\nBody text.";
    const html = markdownToHtml(withFm);
    expect(html).not.toContain("Field Notes");
    expect(html).not.toContain("travel");
    expect(html).toContain("<h1>Real Heading</h1>");
    expect(html).toContain("<p>Body text.</p>");

    const hrOnly = "---\n\n# After Rule\n\n---";
    expect(stripYamlFrontmatter(hrOnly)).toBe(hrOnly);
    expect(markdownToHtml(hrOnly)).toContain("<hr>");
  });

  test("sanitizes XSS payloads inside Markdown", () => {
    const malicious = [
      "<script>alert(1)</script>",
      '<img src="x" onerror="alert(2)">',
      '<iframe src="https://evil.example"></iframe>',
      "[click](javascript:alert(3))",
      "[data](data:text/html,<script>alert(4)</script>)",
      '<a href="https://safe.example" onclick="alert(5)">Safe</a>',
    ].join("\n\n");
    const html = markdownToHtml(malicious);
    expect(html.toLowerCase()).not.toContain("<script");
    expect(html.toLowerCase()).not.toContain("<iframe");
    expect(html.toLowerCase()).not.toContain("<img");
    expect(html.toLowerCase()).not.toContain("onerror");
    expect(html.toLowerCase()).not.toContain("onclick");
    expect(html.toLowerCase()).not.toContain("javascript:");
    expect(html.toLowerCase()).not.toContain("data:text/html");
    expect(html).toContain('href="https://safe.example"');
  });
});

describe("guessText and .md ingest", () => {
  test("recognizes expanded GFM syntax as markdown", () => {
    expect(guessText("> A thoughtful quote").kind).toBe("markdown");
    expect(guessText("1. First step\n2. Second step").kind).toBe("markdown");
    expect(guessText("- [ ] Buy milk\n- [x] Walk dog").kind).toBe("markdown");
    expect(guessText("| a | b |\n|---|---|\n| 1 | 2 |").kind).toBe("markdown");
    expect(guessText("Remember to **ship** it").kind).toBe("markdown");
    expect(guessText("Old ~~price~~ new price").kind).toBe("markdown");
    expect(guessText("Run `bun test` before pushing").kind).toBe("markdown");
    expect(guessText("---\ntitle: Doc\n---\n\nHello world").kind).toBe("markdown");
    expect(looksLikeMarkdown("- [x] Check")).toBe(true);
  });

  test("keeps code, JSON, YAML, CSV, HTML, XML, URL, and plain text accurate", () => {
    expect(guessText('{"a": 1}').kind).toBe("json");
    expect(guessText("https://nook.forsvn.com/board").kind).toBe("url");
    expect(guessText("<svg></svg>").kind).toBe("svg");
    expect(guessText("<div>hi</div>").kind).toBe("html");
    expect(guessText("<note>hi</note>").kind).toBe("xml");
    expect(guessText("name: nook\nkind: canvas").kind).toBe("yaml");
    expect(guessText("a,b\n1,2").kind).toBe("csv");
    expect(guessText("a\tb\n1\t2").kind).toBe("csv");
    expect(guessText("const msg = `hello ${name}`;").kind).toBe("code");
    expect(guessText("Just an ordinary sentence.").kind).toBe("text");
    expect(looksLikeMarkdown("Just an ordinary sentence.")).toBe(false);
  });

  test("keeps .md / .markdown files as note cards even with YAML frontmatter or code", async () => {
    expect(kindFromMime("text/markdown", "data")).toBe("note");

    const mdWithFmAndCode = new File(
      [
        "---\ntitle: Notes\nauthor: Ada\n---\n\n# **Architecture** `v2`\n\n```ts\nconst x = 1;\n```\n\n- [x] Ready",
      ],
      "architecture.md",
      { type: "text/markdown" },
    );
    const item = await itemFromFile(mdWithFmAndCode);
    const result = draftFromPasteItem(item);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.kind).toBe("note");
      expect(result.draft.title).toBe("Architecture v2");
      expect(result.draft.description).toContain(
        "<h1><strong>Architecture</strong> <code>v2</code></h1>",
      );
      expect(result.draft.description).toContain("<pre><code>const x = 1;</code></pre>");
      expect(result.draft.description).toContain('data-type="taskList"');
      expect(result.draft.description).not.toContain("author: Ada");
    }

    const plainMdFile = new File(["const x = 1;\nexport default x;"], "snippet.markdown", {
      type: "",
    });
    const plainItem = await itemFromFile(plainMdFile);
    expect(plainItem.mime).toBe("text/markdown");
    const plainResult = draftFromPasteItem(plainItem);
    expect(plainResult.ok).toBe(true);
    if (plainResult.ok) {
      expect(plainResult.draft.kind).toBe("note");
      expect(noteHtmlFromPaste(plainItem)).toContain("<p>const x = 1;");
    }
  });

  test("enforces the 100 KB note cap for oversized .md files", async () => {
    const bigMd = new File(["# Big\n\n" + "a".repeat(105_000)], "huge.md", {
      type: "text/markdown",
    });
    const item = await itemFromFile(bigMd);
    const result = draftFromPasteItem(item);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.kind).toBe("document");
    }
  });

  test("refuses a Markdown paste whose rendered HTML would exceed the note cap", () => {
    const plain = "**a** ".repeat(15_000);
    expect(plain.length).toBeLessThan(100_000);
    expect(markdownToHtml(plain).length).toBeGreaterThan(100_000);
    const item = itemFromPlainAndHtml(plain, null)!;
    const result = draftFromPasteItem(item);
    expect(result.ok).toBe(false);
    if (result.ok === false) expect(result.reason).toBe(NOTE_TOO_LONG_MESSAGE);
  });

  test("cleans Markdown syntax from auto-derived card titles", () => {
    const paste1 = itemFromPlainAndHtml(
      "> **Important** [Link](https://example.com)\n\nBody",
      null,
    );
    const draft1 = draftFromPasteItem(paste1!);
    expect(draft1.ok && draft1.draft.title).toBe("Important Link");

    const paste2 = itemFromPlainAndHtml("- [x] ~~Old~~ **New** `task`\n- [ ] Next", null);
    const draft2 = draftFromPasteItem(paste2!);
    expect(draft2.ok && draft2.draft.title).toBe("Old New task");
  });
});

describe("itemType and notePreviewHtml", () => {
  test("classifies mixed Markdown with code block or task list as rich, keeping pure code/checklist intact", () => {
    // Pure code stays "code"
    expect(
      itemType(makeNote({ title: "moon.js", description: "<pre><code>const x = 1;</code></pre>" })),
    ).toBe("code");

    // Rich Markdown with heading + paragraph + code block becomes "rich"
    expect(
      itemType(
        makeNote({
          title: "Setup",
          description: markdownToHtml("# Setup\n\nRun this:\n\n```sh\nbun test\n```"),
        }),
      ),
    ).toBe("rich");

    // Pure task list stays "checklist"
    expect(
      itemType(
        makeNote({
          title: "Pack",
          description: markdownToHtml("- [x] Shades\n- [ ] Floatie"),
        }),
      ),
    ).toBe("checklist");

    // Legacy plain-text checklist stays "checklist"
    expect(
      itemType(
        makeNote({
          title: "Pack for Tép",
          description: "<p>[x] Tiny shades</p><p>[ ] Floatie</p>",
        }),
      ),
    ).toBe("checklist");

    // Rich Markdown mixing heading/prose with a task list becomes "rich"
    expect(
      itemType(
        makeNote({
          title: "Sprint",
          description: markdownToHtml("# Sprint\n\nFocus this week:\n\n- [x] Parser\n- [ ] Tests"),
        }),
      ),
    ).toBe("rich");
  });

  test("classifies short notes with inline code, strikethrough, table, or hr as rich", () => {
    expect(itemType(makeNote({ description: "<p>Run <code>bun test</code></p>" }))).toBe("rich");
    expect(itemType(makeNote({ description: "<p><del>old</del></p>" }))).toBe("rich");
    expect(itemType(makeNote({ description: "<p><s>old</s></p>" }))).toBe("rich");
    expect(
      itemType(
        makeNote({
          description:
            "<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>",
        }),
      ),
    ).toBe("rich");
    expect(itemType(makeNote({ description: "<p>Top</p><hr>" }))).toBe("rich");
    expect(itemType(makeNote({ title: "Hi", description: "<p>Short</p>" }))).toBe("short");
  });

  test("notePreviewHtml preserves rich GFM elements and drops a repeated title heading", () => {
    const html = markdownToHtml(
      "# Release **Notes**\n\n- [x] Done\n\n```js\nconst a = 1;\n```\n\n| K | V |\n|---|---|\n| x | 1 |\n\n> Quote\n\n~~Old~~",
    );
    const preview = notePreviewHtml("Release Notes", html);
    expect(preview).not.toContain('data-h="1"');
    expect(preview).toContain('ul data-type="taskList"');
    expect(preview).toContain("<pre><code>const a = 1;</code></pre>");
    expect(preview).toContain("<table>");
    expect(preview).toContain("<blockquote>");
    expect(preview).toContain("<del>Old</del>");
  });

  test("stripHtml and notePreviewText keep table cells separated cleanly", () => {
    const tableHtml =
      "<table><tbody><tr><th><p>Name</p></th><th><p>Val</p></th></tr><tr><td><p>Ada</p></td><td><p>10</p></td></tr></tbody></table>";
    expect(stripHtml(tableHtml)).toBe("Name Val\nAda 10");
    expect(notePreviewText("Table", tableHtml)).toBe("Name Val\nAda 10");
  });
});

describe("htmlToMarkdown round-trip", () => {
  test("round-trips task lists from both sanitized HTML and Tiptap HTML", () => {
    const tiptapTaskHtml =
      '<ul data-type="taskList">' +
      '<li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Ship parser</p></div></li>' +
      '<li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>Write docs</p>' +
      '<ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Add examples</p></div></li></ul>' +
      "</div></li></ul>";
    expect(htmlToMarkdown(tiptapTaskHtml)).toBe(
      "- [x] Ship parser\n- [ ] Write docs\n  - [x] Add examples",
    );

    const sanitizedTaskHtml = markdownToHtml("- [x] One\n- [ ] Two\n  - [x] Sub");
    expect(htmlToMarkdown(sanitizedTaskHtml)).toBe("- [x] One\n- [ ] Two\n  - [x] Sub");
  });

  test("round-trips nested bullet and ordered lists", () => {
    const md = "- parent\n  - child a\n  - child b\n- second\n  1. sub one\n  2. sub two";
    const html = markdownToHtml(md);
    expect(htmlToMarkdown(html)).toBe(md);
  });

  test("round-trips GFM tables from both marked HTML and Tiptap TableKit HTML", () => {
    const markedTable = markdownToHtml(
      "| Name | Score |\n| --- | --- |\n| Ada | 10 |\n| Lin | 9 |",
    );
    expect(htmlToMarkdown(markedTable)).toBe(
      "| Name | Score |\n| --- | --- |\n| Ada | 10 |\n| Lin | 9 |",
    );

    const tiptapTable =
      "<table><tbody><tr><th><p>Key</p></th><th><p>Value</p></th></tr><tr><td><p><code>a|b</code></p></td><td><p><strong>ok</strong></p></td></tr></tbody></table>";
    expect(htmlToMarkdown(tiptapTable)).toBe(
      "| Key | Value |\n| --- | --- |\n| `a\\|b` | **ok** |",
    );
  });
});

describe("Tiptap Markdown paste and table persistence", () => {
  const DOM_GLOBALS = ["window", "document"] as const;
  let saved: (PropertyDescriptor | undefined)[] = [];
  let domWindow: Window;

  beforeEach(() => {
    saved = DOM_GLOBALS.map((key) => Object.getOwnPropertyDescriptor(globalThis, key));
    domWindow = new Window({ url: "https://nook.test/" });
    const values = { window: domWindow, document: domWindow.document };
    for (const key of DOM_GLOBALS) {
      Object.defineProperty(globalThis, key, { configurable: true, value: values[key] });
    }
  });

  afterEach(async () => {
    DOM_GLOBALS.forEach((key, index) => {
      const descriptor = saved[index];
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    });
    await domWindow.happyDOM.close();
  });

  function createEditor(content = "") {
    return new Editor({
      extensions: [StarterKit, TaskList, TaskItem.configure({ nested: true }), TableKit],
      content,
      parseOptions: noteParseOptions,
      injectCSS: false,
    });
  }

  function fakeClipboard(data: Record<string, string>) {
    return { getData: (type: string) => data[type] ?? "" };
  }

  test("converts pasted plain-text Markdown into rich Tiptap nodes including task lists and tables", () => {
    const editor = createEditor("");
    try {
      const md = [
        "## Roadmap",
        "",
        "- [x] Parser",
        "- [ ] Polish",
        "",
        "| Area | Status |",
        "| --- | --- |",
        "| GFM | **Ready** |",
      ].join("\n");

      const handled = handleMarkdownPaste(editor, fakeClipboard({ "text/plain": md }));
      expect(handled).toBe(true);

      const savedHtml = sanitizeHtml(editorHtml(editor) ?? "");
      expect(savedHtml).toContain("<h2>Roadmap</h2>");
      expect(savedHtml).toContain('data-type="taskList"');
      expect(savedHtml).toContain('data-checked="true"');
      expect(savedHtml).toContain('data-checked="false"');
      expect(savedHtml).toContain("<table>");
      expect(savedHtml).toContain("<th><p>Area</p></th>");
      expect(savedHtml).toContain("<td><p><strong>Ready</strong></p></td>");

      // Re-opening saved HTML in a new editor preserves the table and task list
      const reopened = createEditor(savedHtml);
      try {
        const reopenedHtml = sanitizeHtml(editorHtml(reopened) ?? "");
        expect(reopenedHtml).toContain("<table>");
        expect(reopenedHtml).toContain("<th><p>Area</p></th>");
        expect(htmlToMarkdown(reopenedHtml)).toContain("| GFM | **Ready** |");
        expect(htmlToMarkdown(reopenedHtml)).toContain("- [x] Parser");
      } finally {
        reopened.destroy();
      }
    } finally {
      editor.destroy();
    }
  });

  test("pastes a single-paragraph Markdown inline instead of splitting the paragraph", () => {
    const editor = createEditor("<p>Hello world</p>");
    try {
      editor.commands.setTextSelection(7);
      const handled = handleMarkdownPaste(
        editor,
        fakeClipboard({ "text/plain": "**bold** and `code`" }),
      );
      expect(handled).toBe(true);
      expect(editorHtml(editor)).toBe(
        "<p>Hello <strong>bold</strong> and <code>code</code>world</p>",
      );
    } finally {
      editor.destroy();
    }
  });

  test("does not convert Markdown when cursor is inside a codeBlock", () => {
    const editor = createEditor("<pre><code>const x = 1;</code></pre>");
    try {
      editor.commands.setTextSelection(2);
      const handled = handleMarkdownPaste(
        editor,
        fakeClipboard({ "text/plain": "# Not a heading\n\n**not bold**" }),
      );
      expect(handled).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  test("defers when clipboard already contains text/html or non-Markdown plain text", () => {
    const editor = createEditor("");
    try {
      expect(
        handleMarkdownPaste(
          editor,
          fakeClipboard({ "text/plain": "# Heading", "text/html": "<h1>Heading</h1>" }),
        ),
      ).toBe(false);
      expect(
        handleMarkdownPaste(editor, fakeClipboard({ "text/plain": "Just plain words." })),
      ).toBe(false);
    } finally {
      editor.destroy();
    }
  });

  test("sanitizes malicious Markdown before inserting into Tiptap", () => {
    const editor = createEditor("");
    try {
      const handled = handleMarkdownPaste(
        editor,
        fakeClipboard({
          "text/plain": "# Safe\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))",
        }),
      );
      expect(handled).toBe(true);
      const html = editorHtml(editor) ?? "";
      expect(html.toLowerCase()).not.toContain("script");
      expect(html.toLowerCase()).not.toContain("javascript:");
      expect(html).toContain("<h1>Safe</h1>");
    } finally {
      editor.destroy();
    }
  });
});
