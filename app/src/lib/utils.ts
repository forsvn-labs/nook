import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function safeLocalStorageGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function safeLocalStorageSet(key: string, json: string): void {
  try {
    localStorage.setItem(key, json);
  } catch {
    // Storage full or unavailable
  }
}

/** Shallow-compare two Note objects by their visual/data fields. */
export function noteFieldsEqual(
  a: {
    _id: string;
    title: string;
    description?: string;
    x: number;
    y: number;
    width: number;
    height: number;
    zIndex: number;
    color: string;
    trashed: boolean;
    kind?: string;
    mime?: string;
    href?: string;
    fileName?: string;
    fileSize?: number;
    storageId?: string;
    unfurlTitle?: string;
    unfurlImage?: string;
    unfurlDescription?: string;
    unfurlFavicon?: string;
    aspectRatio?: number;
    htmlAlt?: string;
    textPreview?: string;
  },
  b: typeof a,
): boolean {
  if (a === b) return true;
  return (
    a._id === b._id &&
    a.x === b.x &&
    a.y === b.y &&
    a.zIndex === b.zIndex &&
    a.width === b.width &&
    a.height === b.height &&
    a.title === b.title &&
    a.color === b.color &&
    a.trashed === b.trashed &&
    a.description === b.description &&
    a.kind === b.kind &&
    a.mime === b.mime &&
    a.href === b.href &&
    a.fileName === b.fileName &&
    a.fileSize === b.fileSize &&
    a.storageId === b.storageId &&
    a.unfurlTitle === b.unfurlTitle &&
    a.unfurlImage === b.unfurlImage &&
    a.unfurlDescription === b.unfurlDescription &&
    a.unfurlFavicon === b.unfurlFavicon &&
    a.aspectRatio === b.aspectRatio &&
    a.htmlAlt === b.htmlAlt &&
    a.textPreview === b.textPreview
  );
}

/** Calculate pan offset to keep a given anchor point stationary after a zoom change. */
export interface ZoomPanOffset {
  panX: number;
  panY: number;
}

export function zoomAnchoredPan(
  anchorX: number,
  anchorY: number,
  oldZoom: number,
  newZoom: number,
  panX: number,
  panY: number,
): ZoomPanOffset {
  return {
    panX: anchorX / newZoom - anchorX / oldZoom + panX,
    panY: anchorY / newZoom - anchorY / oldZoom + panY,
  };
}

let _domParser: DOMParser | undefined;
function getDomParser(): DOMParser {
  if (!_domParser) _domParser = new DOMParser();
  return _domParser;
}

function formatInlineCode(text: string): string {
  const longest = Math.max(0, ...Array.from(text.matchAll(/`+/g), (m) => m[0].length));
  const fence = "`".repeat(longest + 1);
  const needsSpace = text.startsWith("`") || text.endsWith("`");
  return needsSpace ? `${fence} ${text} ${fence}` : `${fence}${text}${fence}`;
}

export function htmlToMarkdown(html: string): string {
  const doc = getDomParser().parseFromString(html, "text/html");

  function convertTable(table: HTMLElement): string {
    const rows = Array.from(table.querySelectorAll("tr")).filter(
      (tr) => tr.closest("table") === table,
    );
    const matrix = rows
      .map((row) =>
        Array.from(row.children)
          .filter((cell) => {
            const tag = cell.tagName.toLowerCase();
            return tag === "th" || tag === "td";
          })
          .map((cell) =>
            Array.from(cell.childNodes)
              .map((child) => convert(child, 0))
              .join("")
              .replace(/\s*\n+\s*/g, " ")
              .replace(/\|/g, "\\|")
              .trim(),
          ),
      )
      .filter((cells) => cells.length > 0);
    if (matrix.length === 0) return "";
    const colCount = Math.max(...matrix.map((row) => row.length));
    const pad = (row: string[]) => Array.from({ length: colCount }, (_, i) => row[i] ?? "");
    const header = pad(matrix[0]);
    const separator = Array.from({ length: colCount }, () => "---");
    const body = matrix.slice(1).map(pad);
    const lines = [
      `| ${header.join(" | ")} |`,
      `| ${separator.join(" | ")} |`,
      ...body.map((row) => `| ${row.join(" | ")} |`),
    ];
    return `${lines.join("\n")}\n\n`;
  }

  function convertListItem(li: HTMLElement, listDepth: number, prefix: string): string {
    const indent = "  ".repeat(listDepth);
    const ownParts: string[] = [];
    const nestedLists: string[] = [];

    const collectChildren = (container: HTMLElement) => {
      for (const child of Array.from(container.childNodes)) {
        if (child instanceof HTMLElement) {
          const childTag = child.tagName.toLowerCase();
          if (childTag === "ul" || childTag === "ol") {
            nestedLists.push(convertList(child, listDepth + 1));
            continue;
          }
          if (childTag === "label" && li.getAttribute("data-type") === "taskItem") {
            continue;
          }
          if (childTag === "input" && child.getAttribute("type") === "checkbox") {
            continue;
          }
          if (childTag === "div" && li.getAttribute("data-type") === "taskItem") {
            collectChildren(child);
            continue;
          }
        }
        ownParts.push(convert(child, listDepth));
      }
    };

    collectChildren(li);
    const ownText = ownParts
      .join("")
      .replace(/\n{2,}/g, "\n")
      .trim();
    const firstLine = `${indent}${prefix}${ownText}\n`;
    return `${firstLine}${nestedLists.join("")}`;
  }

  function convertList(list: HTMLElement, listDepth: number): string {
    const isOrdered = list.tagName.toLowerCase() === "ol";
    const start = isOrdered ? Number.parseInt(list.getAttribute("start") || "1", 10) || 1 : 1;
    const isTaskList = list.getAttribute("data-type") === "taskList";
    const items = Array.from(list.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && child.tagName.toLowerCase() === "li",
    );
    const body = items
      .map((item, index) => {
        const isTaskItem = isTaskList || item.getAttribute("data-type") === "taskItem";
        const prefix = isTaskItem
          ? item.getAttribute("data-checked") === "true"
            ? "- [x] "
            : "- [ ] "
          : isOrdered
            ? `${start + index}. `
            : "- ";
        return convertListItem(item, listDepth, prefix);
      })
      .join("");
    return listDepth === 0 ? `${body}\n` : body;
  }

  function convert(node: Node, listDepth: number): string {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || "";
    if (!(node instanceof HTMLElement)) return "";
    const el = node;
    const tag = el.tagName.toLowerCase();

    if (tag === "ul" || tag === "ol") return convertList(el, listDepth);
    if (tag === "table") return convertTable(el);
    if (tag === "pre") {
      const code = el.querySelector("code");
      const text = (code ? code.textContent : el.textContent) ?? "";
      return `\`\`\`\n${text.replace(/\n$/, "")}\n\`\`\`\n\n`;
    }
    if (tag === "code") {
      return formatInlineCode(el.textContent || "");
    }

    const children = Array.from(el.childNodes)
      .map((child) => convert(child, listDepth))
      .join("");

    switch (tag) {
      case "strong":
      case "b":
        return `**${children}**`;
      case "em":
      case "i":
        return `*${children}*`;
      case "u":
        return `<u>${children}</u>`;
      case "s":
      case "strike":
      case "del":
        return `~~${children}~~`;
      case "a":
        return `[${children}](${el.getAttribute("href") || ""})`;
      case "br":
        return "\n";
      case "p":
        return `${children}\n\n`;
      case "h1":
        return `# ${children}\n\n`;
      case "h2":
        return `## ${children}\n\n`;
      case "h3":
        return `### ${children}\n\n`;
      case "h4":
        return `#### ${children}\n\n`;
      case "h5":
        return `##### ${children}\n\n`;
      case "h6":
        return `###### ${children}\n\n`;
      case "blockquote": {
        const quoted = children
          .trim()
          .split("\n")
          .map((line) => (line ? `> ${line}` : ">"))
          .join("\n");
        return `${quoted}\n\n`;
      }
      case "hr":
        return "\n---\n\n";
      default:
        return children;
    }
  }

  return convert(doc.body, 0)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Compact relative time for note cards. */
export function relativeTime(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const date = new Date(timestamp);
  const month = date.toLocaleString("en", { month: "short" });
  return `${month} ${date.getDate()}`;
}

// Cache stripHtml results to avoid redundant DOMParser calls
const stripHtmlCache = new Map<string, string>();
const STRIP_HTML_CACHE_MAX = 500;

export function stripHtml(html: string): string {
  const cached = stripHtmlCache.get(html);
  if (cached !== undefined) return cached;

  const doc = getDomParser().parseFromString(html, "text/html");
  for (const cell of doc.body.querySelectorAll("th, td")) {
    if (cell.nextElementSibling) cell.append(" ");
  }
  const blocks = doc.body.querySelectorAll(
    "p, h1, h2, h3, h4, h5, h6, li, tr, br, hr, blockquote, pre",
  );
  blocks.forEach((el) => {
    if (el.tagName === "BR") {
      el.replaceWith("\n");
    } else if (
      el.tagName === "P" &&
      (el.parentElement?.tagName === "TH" || el.parentElement?.tagName === "TD")
    ) {
      return;
    } else {
      el.append("\n");
    }
  });
  const result = (doc.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();

  if (stripHtmlCache.size >= STRIP_HTML_CACHE_MAX) {
    const keys = stripHtmlCache.keys();
    for (let i = 0; i < STRIP_HTML_CACHE_MAX / 4; i++) {
      stripHtmlCache.delete(keys.next().value!);
    }
  }
  stripHtmlCache.set(html, result);
  return result;
}

/** Card preview body: plain text without a first line that repeats the title. */
export function notePreviewText(title: string, description: string | undefined): string {
  if (!description) return "";
  const lines = stripHtml(description).replace(/\r/g, "").split("\n");
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();
  if (lines.length > 0 && lines[0].trim() === title.trim()) lines.shift();
  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
