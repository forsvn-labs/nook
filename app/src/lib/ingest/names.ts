import { extForMime, extFromName } from "./mime";

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function timestampName(stem: string, ext: string, now = new Date()): string {
  const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  return `${stem}-${stamp}.${ext}`;
}

export function nameFromUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const last = url.pathname.split("/").filter(Boolean).pop();
    if (last && /\.[A-Za-z0-9]{1,8}$/.test(last)) return decodeURIComponent(last);
    const host = url.hostname.replace(/^www\./, "").replace(/\./g, "-");
    return last ? `${host}-${decodeURIComponent(last)}` : host;
  } catch {
    return "download";
  }
}

export function nameForPastedFile(name: string, mime: string, now = new Date()): string {
  const trimmed = name.trim();
  const looksLikeScreenshot = /^image(?:\.[a-z0-9]{1,8})?$/i.test(trimmed);
  if (mime.toLowerCase().startsWith("image/") && looksLikeScreenshot) {
    return timestampName("clipboard", extFromName(trimmed) || extForMime(mime), now);
  }
  return trimmed || timestampName("file", extForMime(mime), now);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1000;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const shown = value >= 100 ? String(Math.round(value)) : value.toFixed(1);
  return `${shown} ${units[unit]}`;
}

export function sanitizeFileStem(name: string): string {
  const encoder = new TextEncoder();
  const cleaned = Array.from(name, (ch) => {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 32 || code === 127 || /[<>:"/\\|?*]/.test(ch)) return "-";
    return ch;
  })
    .join("")
    .trim()
    .replace(/[. ]+$/g, "");
  const base = cleaned && cleaned !== "." && cleaned !== ".." ? cleaned : "paste";
  const stem = base.split(".", 1)[0] ?? base;
  const reserved = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i.test(stem) ? `_${base}` : base;
  if (encoder.encode(reserved).length <= 200) return reserved;
  const dot = reserved.lastIndexOf(".");
  const ext = dot > 0 ? `.${reserved.slice(dot + 1, dot + 25)}` : "";
  const head = dot > 0 ? reserved.slice(0, dot) : reserved;
  let kept = "";
  for (const ch of head) {
    const next = `${kept}${ch}${ext}`;
    if (encoder.encode(next).length > 200) break;
    kept += ch;
  }
  return `${kept || "paste"}${ext}`;
}
