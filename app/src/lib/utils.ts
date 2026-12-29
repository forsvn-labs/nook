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

export function htmlToMarkdown(html: string): string {
  const doc = getDomParser().parseFromString(html, "text/html");

  function convert(node: Node, listPosition = 0): string {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || "";
    if (!(node instanceof HTMLElement)) return "";
    const el = node;
    const tag = el.tagName.toLowerCase();
    if (tag === "table") {
      const rows = Array.from(el.querySelectorAll("tr"), (row) =>
        Array.from(row.children, (cell) =>
          convert(cell).trim().replaceAll("|", "\\|").replace(/\n+/g, " "),
        ),
      );
      if (!rows.length) return "";
      rows.splice(
        1,
        0,
        rows[0].map(() => "---"),
      );
      return rows.map((cells) => `| ${cells.join(" | ")} |`).join("\n") + "\n\n";
    }
    let position = 0;
    const children = Array.from(el.childNodes, (child) => {
      // Match the position in ol.children, including non-li elements.
      if (tag === "ol" && child.nodeType === Node.ELEMENT_NODE) position++;
      return convert(child, position);
    }).join("");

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
      case "ul":
        return `${children}\n`;
      case "ol":
        return `${children}\n`;
      case "li": {
        const prefix = listPosition ? `${listPosition}. ` : "- ";
        return `${prefix}${children.trim()}\n`;
      }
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
      case "code":
        return `\`${children}\``;
      case "pre": {
        const code = el.querySelector("code");
        const text = code ? code.textContent || "" : children;
        const language = code?.className.match(/^language-([\w.+#-]+)$/)?.[1] ?? "";
        const fence = "`".repeat(
          Math.max(3, ...Array.from(text.matchAll(/`+/g), ([run]) => run.length + 1)),
        );
        return `${fence}${language}\n${text}\n${fence}\n\n`;
      }
      case "blockquote":
        return (
          children
            .split("\n")
            .filter(Boolean)
            .map((l) => `> ${l}`)
            .join("\n") + "\n\n"
        );
      case "hr":
        return "\n---\n\n";
      default:
        return children;
    }
  }

  return convert(doc.body)
    .replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$|\n{3,}/gm, (part) =>
      part.startsWith("`") ? part : "\n\n",
    )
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

export function stripHtml(html: string): string {
  const doc = getDomParser().parseFromString(html, "text/html");
  const blocks = doc.body.querySelectorAll(
    "p, h1, h2, h3, h4, h5, h6, li, br, hr, blockquote, pre, th, td, tr",
  );
  blocks.forEach((el) => {
    if (el.tagName === "BR") {
      el.replaceWith("\n");
    } else {
      el.append("\n");
    }
  });
  return (doc.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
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
