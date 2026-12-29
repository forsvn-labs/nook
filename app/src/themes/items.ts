import type { NoteData } from "@/lib/note-context";
import { vimeoId, youtubeId } from "@/lib/ingest";
import { notePreviewText } from "@/lib/utils";
import type { Item } from "./contract";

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
      if (/<table\b|<code[^>]*class="language-mermaid"|<pre><code>mermaid/i.test(body))
        return "rich";
      if (/<pre\b/i.test(body) && /<(p|h[1-6]|ul|ol|blockquote|hr)\b/i.test(body)) return "rich";
      if (
        /<pre\b/i.test(body) ||
        note.title.startsWith("```") ||
        /^(?:const |let |function |def |import |class |[.#][\w-]+ *\{)/.test(note.title)
      )
        return "code";
      if (
        /data-type=["']taskItem/i.test(body) ||
        /^(?:[-*] )?\[[ xX]\]/m.test(`${note.title}\n${text}`)
      )
        return "checklist";
      return text.length > 85 || /<(strong|em|h[1-6]|ul|ol|blockquote)\b|<\/p>\s*<p/i.test(body)
        ? "rich"
        : "short";
    }
  }
}
