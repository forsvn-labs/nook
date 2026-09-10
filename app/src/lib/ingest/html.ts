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
    const cells = Array.from(row.querySelectorAll("th,td")).map((cell) => csvEscape(cell.textContent ?? ""));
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

export function markdownToHtml(markdown: string): string {
  const escaped = escapeText(markdown);
  const withCode = escaped.replace(/```([\s\S]*?)```/g, (_all, body: string) => `<pre><code>${body}</code></pre>`);
  const withInline = withCode
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2">$1</a>');
  const lines = withInline.split(/\r?\n/);
  const html: string[] = [];
  for (const line of lines) {
    if (/^###\s+/.test(line)) html.push(`<h3>${line.replace(/^###\s+/, "")}</h3>`);
    else if (/^##\s+/.test(line)) html.push(`<h2>${line.replace(/^##\s+/, "")}</h2>`);
    else if (/^#\s+/.test(line)) html.push(`<h1>${line.replace(/^#\s+/, "")}</h1>`);
    else if (/^[-*]\s+/.test(line)) html.push(`<ul><li>${line.replace(/^[-*]\s+/, "")}</li></ul>`);
    else if (line.trim() === "") html.push("");
    else html.push(`<p>${line}</p>`);
  }
  return html.join("\n").replace(/<\/ul>\s*<ul>/g, "");
}

function escapeText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
