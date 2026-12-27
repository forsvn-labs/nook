import type { NoteData } from "@/lib/note-context";
import { vimeoId, youtubeId } from "@/lib/ingest";
import { notePreviewText } from "@/lib/utils";
import type { Item } from "./contract";

function topLevelBlocks(body: string): Element[] | null {
  if (typeof DOMParser === "undefined") return null;
  const doc = new DOMParser().parseFromString(body, "text/html");
  return Array.from(doc.body.children).filter((el) => {
    const tag = el.tagName.toLowerCase();
    if (tag === "hr" || tag === "pre" || tag === "table") return true;
    return Boolean((el.textContent ?? "").trim());
  });
}

function isPureCodeBody(body: string): boolean {
  if (!/<pre\b/i.test(body)) return false;
  const blocks = topLevelBlocks(body);
  if (!blocks) {
    return !/<(h[1-6]|p|ul|ol|blockquote|table|hr)\b/i.test(body);
  }
  return blocks.length > 0 && blocks.every((el) => el.tagName.toLowerCase() === "pre");
}

function isPureTaskListBody(body: string): boolean {
  if (!/data-type=["']taskItem/i.test(body)) return false;
  const blocks = topLevelBlocks(body);
  if (!blocks) {
    return !/<(h[1-6]|blockquote|table|hr|pre|ol)\b/i.test(body);
  }
  return (
    blocks.length > 0 &&
    blocks.every(
      (el) => el.tagName.toLowerCase() === "ul" && el.getAttribute("data-type") === "taskList",
    )
  );
}

function isPurePlainChecklist(body: string, title: string, text: string): boolean {
  if (/<(h[1-6]|ul|ol|blockquote|table|hr|pre)\b/i.test(body)) return false;
  const lines = (text || title)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.length > 0 && lines.every((line) => /^(?:[-*] )?\[[ xX]\]/.test(line));
}

export function itemType(note: NoteData, previewText?: string): Item {
  switch (note.kind) {
    case "image":
      return note.mime?.split(";")[0] === "image/gif" ? "gif" : "image";
    case "video":
      return "video";
    case "audio":
      return "voice";
    case "document":
      return "file";
    case "data":
      return "code";
    case "link": {
      const href = note.href || note.title;
      if (youtubeId(href) || vimeoId(href)) return "video";
      try {
        const { hostname, pathname } = new URL(href);
        if (/(^|\.)(x\.com|twitter\.com|threads\.(net|com))$/.test(hostname)) return "post";
        if (/(^|\.)(spotify\.com|soundcloud\.com|music\.apple\.com)$/.test(hostname)) return "song";
        if (
          /^(maps\.google\.|maps\.apple\.|maps\.app\.goo\.gl$)/.test(hostname) ||
          (hostname.includes("google.") && pathname.startsWith("/maps")) ||
          hostname.endsWith("openstreetmap.org")
        )
          return "map";
        if (hostname.endsWith("tiktok.com") && pathname.includes("/video/")) return "video";
      } catch {
        /* Legacy links still have a title. */
      }
      return "link";
    }
    default: {
      const body = note.description ?? "";
      const text = previewText ?? notePreviewText(note.title, body);
      if (/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(text || note.title.trim())) return "color";
      const hasRichMarkup =
        /<(strong|em|b|i|u|code|del|s|h[1-6]|ul|ol|blockquote|table|hr|pre|a)\b|<\/p>\s*<p/i.test(
          body,
        );
      if (
        isPureCodeBody(body) ||
        (!hasRichMarkup &&
          (note.title.startsWith("```") ||
            /^(?:const |let |function |def |import |class |[.#][\w-]+ *\{)/.test(note.title)))
      )
        return "code";
      if (isPureTaskListBody(body) || isPurePlainChecklist(body, note.title, text))
        return "checklist";
      return text.length > 85 || hasRichMarkup ? "rich" : "short";
    }
  }
}
