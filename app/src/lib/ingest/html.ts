import MarkdownIt from "markdown-it";
import { isMermaidSource } from "./guess";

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

const ALLOWED_ATTRS = new Set(["href", "colspan", "rowspan", "data-type", "data-checked"]);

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
  if (!html || !canUseDom()) return "";
  return sanitizedBody(html).innerHTML;
}

export function sanitizedBody(html: string): HTMLElement {
  const doc = requireDom().parseFromString(html, "text/html");
  for (const node of Array.from(doc.body.querySelectorAll("*"))) {
    const tag = node.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag) || tag === "script" || tag === "style" || tag === "iframe") {
      node.remove();
      continue;
    }
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase();
      // Only Tiptap's fenced-code language may survive as a class.
      if (tag === "code" && name === "class" && /^language-[\w.+#-]+$/.test(attr.value)) continue;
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
    }
  }
  return doc.body;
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

// Raw HTML stays literal. Never fetch external images from a pasted note.
const markdown = new MarkdownIt({ html: false, breaks: true });
markdown.renderer.rules.image = (tokens, index) => markdown.utils.escapeHtml(tokens[index].content);
markdown.renderer.rules.fence = (tokens, index) => {
  const { info, content } = tokens[index];
  const lang = info.trim().split(/\s+/, 1)[0];
  const marker = /^[\w.+#-]+$/.test(lang) ? ` class="language-${lang.toLowerCase()}"` : "";
  const source = markdown.utils.escapeHtml(content.replace(/\n$/, ""));
  return `<pre><code${marker}>${source}</code></pre>`;
};

export function markdownToHtml(source: string): string {
  if (isMermaidSource(source)) {
    return `<pre><code class="language-mermaid">${markdown.utils.escapeHtml(source.trim())}</code></pre>`;
  }
  const tokens = markdown.parse(source, {});
  // Markdown tables normally discard extra cells. Keep the source instead.
  if (tokens.some((token) => token.type === "table_open")) {
    const lines = source.split(/\r?\n/);
    const columns = (line: string) =>
      line
        .trim()
        .replace(/^\||(?<!\\)\|$/g, "")
        .split(/(?<!\\)\|/).length;
    for (const token of tokens) {
      if (token.type !== "table_open" || !token.map) continue;
      const [start, end] = token.map;
      const width = columns(lines[start]);
      if (lines.slice(start + 2, end).some((line) => columns(line) > width)) {
        return `<p>${markdown.utils.escapeHtml(source).replace(/\r?\n/g, "<br>")}</p>`;
      }
    }
  }
  // Tiptap preserves whitespace. Formatting newlines between tags create empty paragraphs.
  return sanitizeHtml(
    markdown.renderer
      .render(tokens, markdown.options, {})
      .trim()
      .replace(/>\n</g, "><")
      .replace(/<br>\n/g, "<br>"),
  );
}
