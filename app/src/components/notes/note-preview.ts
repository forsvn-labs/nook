import { sanitizeHtml } from "@/lib/ingest";

const cache = new Map<string, string>();
const CACHE_MAX = 300;

/**
 * Card body as safe HTML that keeps bold, lists, quotes and code. Headings
 * become `<p data-h>` so a card has one heading: its title. A first line that
 * repeats the title is dropped.
 */
export function notePreviewHtml(title: string, description: string | undefined): string {
  if (!description) return "";
  const key = `${title}\u0000${description}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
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
  const html = body.innerHTML.trim();
  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(key, html);
  return html;
}
