import { Marked, type Tokens } from "marked";

const ALLOWED_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "del",
  "div",
  "em",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "i",
  "li",
  "ol",
  "p",
  "pre",
  "s",
  "span",
  "strong",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
]);

const ALLOWED_ATTRS = new Set(["href", "colspan", "rowspan", "start", "data-type", "data-checked"]);

function canUseDom(): boolean {
  return typeof DOMParser !== "undefined";
}

function requireDom(): DOMParser {
  if (!canUseDom()) {
    throw new Error("HTML parsing needs a browser DOM.");
  }
  return new DOMParser();
}

/** Strip scripts, handlers, and javascript: URLs. Equivalent to a tight DOMPurify profile. */
export function sanitizeHtml(html: string): string {
  if (!html) return "";
  if (!canUseDom()) return "";
  const doc = requireDom().parseFromString(html, "text/html");
  for (const node of Array.from(doc.body.querySelectorAll("*"))) {
    const tag = node.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag) || tag === "script" || tag === "style" || tag === "iframe") {
      node.remove();
      continue;
    }
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || !ALLOWED_ATTRS.has(name)) {
        node.removeAttribute(attr.name);
        continue;
      }
      if (name === "href") {
        const value = attr.value.trim();
        if (!/^(https?:|mailto:|#)/i.test(value)) node.removeAttribute(attr.name);
      }
      if (name === "data-checked" && attr.value !== "true" && attr.value !== "false") {
        node.removeAttribute(attr.name);
      }
      if (name === "start" && !/^\d+$/.test(attr.value.trim())) {
        node.removeAttribute(attr.name);
      }
    }
  }
  return doc.body.innerHTML;
}

export function csvFromHtmlTable(html: string): string | null {
  if (!html || !canUseDom()) return null;
  const doc = requireDom().parseFromString(html, "text/html");
  const table = doc.querySelector("table");
  if (!table) return null;
  const rows = Array.from(table.querySelectorAll("tr"));
  if (rows.length === 0) return null;
  const lines = rows.map((row) => {
    const cells = Array.from(row.querySelectorAll("th,td")).map((cell) =>
      csvEscape(cell.textContent ?? ""),
    );
    return cells.join(",");
  });
  return lines.join("\n");
}

export function textFromHtml(html: string): string {
  if (!html || !canUseDom()) return "";
  const doc = requireDom().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

function csvEscape(value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (/[",\n]/.test(trimmed)) return `"${trimmed.replace(/"/g, '""')}"`;
  return trimmed;
}

const FRONTMATTER_RE = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** Strip leading YAML frontmatter (`---\n...\n---`) from a Markdown document if present. */
export function stripYamlFrontmatter(markdown: string): string {
  const match = FRONTMATTER_RE.exec(markdown);
  if (!match) return markdown;
  const block = match[1] ?? "";
  if (block.trim() === "") return markdown.slice(match[0].length);
  const nonEmpty = block.split(/\r?\n/).filter((line) => line.trim() !== "");
  const hasKey = nonEmpty.some((line) => /^[A-Za-z_][\w-]*\s*:/.test(line));
  const allYaml = nonEmpty.every(
    (line) =>
      /^[A-Za-z_][\w-]*\s*:/.test(line) ||
      /^[ \t]+/.test(line) ||
      /^-\s+/.test(line) ||
      line.trim().startsWith("#"),
  );
  return hasKey && allYaml ? markdown.slice(match[0].length) : markdown;
}

const markdownParser = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    code({ text }: Tokens.Code) {
      return `<pre><code>${escapeText(text)}</code></pre>\n`;
    },
    checkbox() {
      return "";
    },
    list(token: Tokens.List) {
      if (token.ordered) {
        const start = token.start ?? 1;
        const startAttr = start !== 1 ? ` start="${start}"` : "";
        const body = token.items
          .map((item) => {
            if (!item.task) return this.listitem(item);
            // Tiptap task lists accept only bullet containers. Keep ordered task
            // items as ordinary numbered items with their checkbox as text so
            // numbering, start value, and re-export survive.
            const marker = item.checked ? "[x] " : "[ ] ";
            const parsed = this.parser.parse(item.tokens).trim();
            const content = parsed.startsWith("<p>")
              ? parsed.replace("<p>", `<p>${marker}`)
              : `${marker}${parsed}`;
            return `<li>${content}</li>\n`;
          })
          .join("");
        return `<ol${startAttr}>\n${body}</ol>\n`;
      }
      const chunks: string[] = [];
      let currentTask: boolean | null = null;
      let buffer: string[] = [];
      const flush = () => {
        if (buffer.length === 0) return;
        const attrs = currentTask ? ' data-type="taskList"' : "";
        chunks.push(`<ul${attrs}>\n${buffer.join("")}</ul>\n`);
        buffer = [];
      };
      for (const item of token.items) {
        const isTask = Boolean(item.task);
        if (currentTask !== null && currentTask !== isTask) flush();
        currentTask = isTask;
        buffer.push(this.listitem(item));
      }
      flush();
      return chunks.join("");
    },
    listitem(item: Tokens.ListItem) {
      if (!item.task) {
        return `<li>${this.parser.parse(item.tokens)}</li>\n`;
      }
      const checked = item.checked ? "true" : "false";
      const parts: string[] = [];
      for (const token of item.tokens) {
        if (token.type === "checkbox") continue;
        if (token.type === "text") {
          const inline = this.parser.parse([token]).trim();
          if (inline) parts.push(`<p>${inline}</p>`);
        } else {
          const block = this.parser.parse([token]);
          if (block) parts.push(block);
        }
      }
      const body = parts.join("").trim() || "<p></p>";
      return `<li data-type="taskItem" data-checked="${checked}">${body}</li>\n`;
    },
  },
});

export function markdownToHtml(markdown: string): string {
  const stripped = stripYamlFrontmatter(markdown);
  if (!stripped.trim()) return "";
  const rawHtml = markdownParser.parse(stripped, { async: false });
  return sanitizeHtml(rawHtml).trim();
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
