import { markdownToHtml, sanitizeHtml } from "@/lib/ingest/html";
import { hasMarkdownTable } from "@/lib/ingest/guess";
import { htmlToMarkdown } from "@/lib/utils";

// Old board pastes stored table lines in one paragraph with breaks, or one
// paragraph per row. Only replace complete tables outside code and rich blocks.
function recoverTables(body: HTMLElement) {
  for (const start of Array.from(body.children)) {
    if (start.parentElement !== body || start.tagName !== "P" || !start.textContent?.includes("|"))
      continue;
    const separator = start.querySelector("br")
      ? htmlToMarkdown(start.innerHTML).split("\n", 2)[1]
      : start.nextElementSibling?.textContent;
    if (!separator || !hasMarkdownTable(separator)) continue;
    const rows = [start];
    let next = start.nextElementSibling;
    while (next?.tagName === "P" && next.textContent?.includes("|")) {
      rows.push(next);
      next = next.nextElementSibling;
    }
    const source = rows.map((row) => htmlToMarkdown(row.innerHTML)).join("\n");
    const fragment = body.ownerDocument.createElement("div");
    fragment.innerHTML = markdownToHtml(source);
    if (fragment.children.length !== 1 || fragment.firstElementChild?.tagName !== "TABLE") continue;
    start.replaceWith(fragment.firstElementChild);
    for (const row of rows.slice(1)) row.remove();
  }
}

// The old parser put paragraphs inside <code>. Opening the old editor
// moved them after <pre> as individually marked lines instead.
function recoverDiagrams(body: HTMLElement) {
  for (const pre of body.querySelectorAll("pre")) {
    const code = pre.firstElementChild;
    if (
      code?.tagName !== "CODE" ||
      code.className ||
      code.firstChild?.textContent?.trim() !== "mermaid"
    )
      continue;
    const lines = Array.from(code.querySelectorAll("p"), (p) => p.textContent ?? "");
    if (!lines.length) {
      let next = pre.nextElementSibling;
      const gap = next?.tagName === "P" && !next.textContent?.trim() ? next : null;
      if (gap) next = gap.nextElementSibling;
      while (
        next?.tagName === "P" &&
        next.childNodes.length === 1 &&
        next.firstElementChild?.tagName === "CODE"
      ) {
        lines.push(next.textContent ?? "");
        const line = next;
        next = next.nextElementSibling;
        line.remove();
      }
      if (lines.length) gap?.remove();
    }
    if (!lines.length) continue;
    code.className = "language-mermaid";
    code.textContent = lines.join("\n").replace(/^\n|\n$/g, "");
    pre.replaceChildren(code);
  }
}

export function noteBody(description: string): HTMLElement {
  const body = new DOMParser().parseFromString(sanitizeHtml(description), "text/html").body;
  if (description.includes("|")) recoverTables(body);
  if (description.includes("mermaid")) recoverDiagrams(body);
  return body;
}
