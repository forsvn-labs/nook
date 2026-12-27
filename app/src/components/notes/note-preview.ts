import { sanitizeHtml } from "@/lib/ingest";
import { notePreviewText } from "@/lib/utils";
import type { Item } from "@/themes/contract";

/** A code note takes its title from the first code line, so keep that line. */
export function cardPreviewTextFor(
  item: Item,
  previewText: string,
  description: string | undefined,
): string {
  return item === "code" ? notePreviewText("", description) : previewText;
}

/** Structured checklist entries for the card preview, including nested plain lists. */
export function checklistItemsFromHtml(html: string): { checked: boolean; label: string }[] | null {
  if (!/data-type=["']taskItem/i.test(html) || typeof DOMParser === "undefined") return null;
  const doc = new DOMParser().parseFromString(sanitizeHtml(html), "text/html");
  const nodes = Array.from(doc.body.querySelectorAll('li[data-type="taskItem"]'));
  if (nodes.length === 0) return null;
  return nodes.slice(0, 8).map((li) => {
    const clone = li.cloneNode(true);
    if (clone instanceof HTMLElement) {
      // Nested task items render as their own entries. Ordinary nested lists
      // stay inline so details such as "- [ ] Parent\n  - detail" are shown.
      for (const nested of Array.from(clone.querySelectorAll('ul[data-type="taskList"]'))) {
        nested.remove();
      }
      for (const nested of Array.from(clone.querySelectorAll("ul, ol"))) {
        nested.replaceWith(` ${nested.textContent?.replace(/\s+/g, " ").trim() ?? ""} `);
      }
    }
    return {
      checked: li.getAttribute("data-checked") === "true",
      label: (clone.textContent ?? "").replace(/\s+/g, " ").trim(),
    };
  });
}

/**
 * Card body as safe HTML that keeps bold, lists, quotes and code. Headings
 * become `<p data-h>` so a card has one heading: its title. A first line that
 * repeats the title is dropped.
 */
export function notePreviewHtml(title: string, description: string | undefined): string {
  if (!description) return "";
  const body = new DOMParser().parseFromString(sanitizeHtml(description), "text/html").body;
  for (const heading of Array.from(body.querySelectorAll("h1,h2,h3,h4,h5,h6"))) {
    const line = body.ownerDocument.createElement("p");
    line.setAttribute("data-h", heading.tagName.slice(1));
    line.append(...Array.from(heading.childNodes));
    heading.replaceWith(line);
  }
  const blank = (node: Element | null) =>
    node !== null && node.tagName !== "HR" && !(node.textContent ?? "").trim();
  while (blank(body.firstElementChild)) body.firstElementChild?.remove();
  const first = body.firstElementChild;
  if (first?.tagName === "P" && (first.textContent ?? "").trim() === title.trim()) first.remove();
  while (blank(body.lastElementChild)) body.lastElementChild?.remove();
  return body.innerHTML.trim();
}
