import { blobFromDataUrl } from "./data-url";
import { guessText, type TextGuess } from "./guess";
import type { CardKind } from "./kinds";
import {
  extForMime,
  isAudioMime,
  isDataMime,
  isDocumentMime,
  isImageMime,
  isTextLikeMime,
  isVideoMime,
  labelForMime,
  mimeForName,
} from "./mime";
import { nameForPastedFile, nameFromUrl, timestampName } from "./names";
import { csvFromHtmlTable, markdownToHtml, sanitizeHtml, textFromHtml } from "./html";

export interface TextVariant {
  key: string;
  label: string;
  text: string;
  mime: string;
  ext: string;
}

export interface PasteItem {
  name: string;
  mime: string;
  blob: Blob;
  text: string | null;
  label: string;
  href: string | null;
  variants: TextVariant[];
  variantKey: string;
}

export interface ClipboardPart {
  type: string;
  blob: Blob;
}

export async function readAsTextIfPossible(blob: Blob, limit = 2_000_000): Promise<string | null> {
  if (blob.size > limit) return null;
  const buffer = await blob.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return null;
  }
}

export function textVariants(plain: string, html: string | null): TextVariant[] {
  const guess = guessText(plain);
  const variants: TextVariant[] = [
    { key: "primary", label: guess.label, text: plain, mime: guess.mime, ext: guess.ext },
  ];
  if (guess.formatted && guess.formatted !== plain) {
    variants.push({
      key: "formatted",
      label: "Formatted",
      text: guess.formatted,
      mime: guess.mime,
      ext: guess.ext,
    });
  }
  if (guess.kind !== "text" && guess.kind !== "url") {
    variants.push({
      key: "plain",
      label: "Plain text",
      text: plain,
      mime: "text/plain",
      ext: "txt",
    });
  }
  const htmlText = html?.trim() ?? "";
  if (htmlText && htmlText !== plain.trim()) {
    variants.push({
      key: "html",
      label: "Rich HTML",
      text: htmlText,
      mime: "text/html",
      ext: "html",
    });
    const csv = guess.kind !== "csv" ? csvFromHtmlTable(htmlText) : null;
    if (csv) {
      variants.push({ key: "csv", label: "Table (CSV)", text: csv, mime: "text/csv", ext: "csv" });
    }
  }
  return variants;
}

export function itemFromPlainAndHtml(plain: string, html: string | null): PasteItem | null {
  const htmlText = html?.trim() ?? "";
  let body = plain;
  if (!body.trim() && htmlText) {
    body = textFromHtml(htmlText);
  }
  if (!body.trim() && !htmlText) return null;
  const decoded = blobFromDataUrl(plain);
  if (decoded) {
    const ext = extForMime(decoded.mime);
    return {
      name: timestampName("decoded", ext),
      mime: decoded.mime,
      blob: decoded.blob,
      text: decoded.text,
      label: `Decoded data URL · ${labelForMime(decoded.mime)}`,
      href: null,
      variants: [],
      variantKey: "",
    };
  }
  const variants = textVariants(body, html);
  const primary = variants[0];
  if (!primary) return null;
  const guess = guessText(body);
  const stem = guess.kind === "url" ? nameFromUrl(body).slice(0, 40) || "link" : "paste";
  return {
    name: timestampName(stem, primary.ext),
    mime: primary.mime,
    blob: new Blob([primary.text], { type: primary.mime }),
    text: primary.text,
    label: primary.label,
    href: guess.kind === "url" ? body.trim() : null,
    variants: variants.length > 1 ? variants : [],
    variantKey: primary.key,
  };
}

export async function itemFromFile(file: File, name = file.name): Promise<PasteItem> {
  const mime = file.type || mimeForName(file.name);
  const blob = mime === file.type ? file : new Blob([file], { type: mime });
  const text = isTextLikeMime(mime) ? await readAsTextIfPossible(blob) : null;
  return {
    name: name || timestampName("file", extForMime(mime)),
    mime,
    blob,
    text,
    label: labelForMime(mime),
    href: null,
    variants: [],
    variantKey: "",
  };
}

/** RFC 2483 uri-list: one URI per line, `#` comments ignored. */
export function urlsFromUriList(raw: string): string[] {
  const urls: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const token = trimmed.split(/\s+/)[0] ?? "";
    if (/^https?:\/\/\S+$/i.test(token)) urls.push(token);
  }
  return urls;
}

function itemsFromUrls(urls: string[], html: string | null): PasteItem[] {
  const sharedHtml = urls.length === 1 ? html : null;
  return urls
    .map((url) => itemFromPlainAndHtml(url, sharedHtml))
    .filter((item): item is PasteItem => item !== null);
}

export async function itemsFromClipboardParts(parts: ClipboardPart[]): Promise<PasteItem[]> {
  const files = parts.filter((part) => !part.type.startsWith("text/") || part.type === "text/rtf");
  if (files.length > 0) {
    return Promise.all(
      files.map((part) =>
        itemFromFile(
          new File([part.blob], timestampName("clipboard", extForMime(part.type)), {
            type: part.type,
          }),
        ),
      ),
    );
  }
  const plainPart = parts.find((part) => part.type === "text/plain");
  const htmlPart = parts.find((part) => part.type === "text/html");
  const uriPart = parts.find((part) => part.type === "text/uri-list");
  const html = htmlPart ? await htmlPart.blob.text() : null;
  if (uriPart) {
    const urls = urlsFromUriList(await uriPart.blob.text());
    if (urls.length > 0) return itemsFromUrls(urls, html);
  }
  const plain = plainPart ? await plainPart.blob.text() : "";
  const item = itemFromPlainAndHtml(plain, html);
  if (item) return [item];
  const leftovers = parts.filter(
    (part) =>
      part.type !== "text/plain" && part.type !== "text/html" && part.type !== "text/uri-list",
  );
  if (leftovers.length === 0) return [];
  return Promise.all(
    leftovers.map((part) =>
      itemFromFile(
        new File([part.blob], timestampName("clipboard", extForMime(part.type)), {
          type: part.type,
        }),
      ),
    ),
  );
}

function filesFromDataTransfer(data: ClipboardTransfer): File[] {
  const listed = Array.from(data.files ?? []).filter(Boolean);
  if (listed.length > 0) return listed;
  const fromItems: File[] = [];
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind !== "file") continue;
    const file = item.getAsFile();
    if (file) fromItems.push(file);
  }
  return fromItems;
}

export interface ClipboardTransfer {
  files?: ArrayLike<File>;
  items?: ArrayLike<{ kind: string; type: string; getAsFile: () => File | null }>;
  types?: ArrayLike<string>;
  getData: (type: string) => string;
}

export async function itemsFromDataTransfer(
  data: ClipboardTransfer,
  source: "paste" | "drop",
): Promise<PasteItem[]> {
  const files = filesFromDataTransfer(data);
  if (files.length > 0) {
    return Promise.all(
      files.map((file) =>
        itemFromFile(
          file,
          source === "paste" ? nameForPastedFile(file.name, file.type) : file.name,
        ),
      ),
    );
  }
  const urls = urlsFromUriList(data.getData("text/uri-list"));
  if (urls.length > 0) {
    return itemsFromUrls(urls, data.getData("text/html") || null);
  }
  const item = itemFromPlainAndHtml(data.getData("text/plain"), data.getData("text/html") || null);
  if (item) return [item];
  const known = new Set(["text/plain", "text/html", "text/uri-list", "Files", "text/rtf"]);
  // Read every type synchronously: browsers clear event clipboard data once the
  // handler returns, so a getData call after an await would see an empty string.
  const custom: { type: string; text: string }[] = [];
  for (const type of Array.from(data.types ?? [])) {
    if (known.has(type)) continue;
    const text = data.getData(type);
    if (text) custom.push({ type, text });
  }
  return Promise.all(
    custom.map(({ type, text }) =>
      itemFromFile(new File([text], timestampName("clipboard", extForMime(type)), { type })),
    ),
  );
}

export async function itemsFromFileList(files: File[]): Promise<PasteItem[]> {
  return Promise.all(files.map((file) => itemFromFile(file)));
}

export function kindFromGuess(guess: TextGuess): CardKind {
  switch (guess.kind) {
    case "url":
      return "link";
    case "svg":
      return "image";
    case "json":
    case "csv":
    case "xml":
    case "yaml":
    case "code":
      return "data";
    case "html":
    case "markdown":
    case "text":
      return "note";
    default:
      return "note";
  }
}

export function kindFromMime(mime: string, guessKind?: CardKind): CardKind {
  if (isImageMime(mime)) return "image";
  if (isVideoMime(mime)) return "video";
  if (isAudioMime(mime)) return "audio";
  if (isDocumentMime(mime)) return "document";
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (type === "text/markdown") return "note";
  if (isDataMime(mime) || guessKind === "data") return "data";
  if (!type || type === "application/octet-stream") return "document";
  if (guessKind) return guessKind;
  if (type.startsWith("text/")) return "note";
  return "document";
}

const FILE_EXT =
  /\.(?:gif|jpe?g|png|webp|avif|bmp|svg|ico|pdf|docx?|xlsx?|pptx?|mp4|mov|webm|mp3|wav|m4a|ogg|flac|zip|json|csv|tsv|xml|ya?ml|html?|md|txt)$/i;

export function isDirectFileUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    const last = parsed.pathname.split("/").pop() ?? "";
    return FILE_EXT.test(last);
  } catch {
    return false;
  }
}

export function youtubeId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname === "youtu.be") return parsed.pathname.slice(1).split("/")[0] || null;
    if (
      parsed.hostname.endsWith("youtube.com") ||
      parsed.hostname.endsWith("youtube-nocookie.com")
    ) {
      if (parsed.searchParams.get("v")) return parsed.searchParams.get("v");
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts") return parts[1] ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

export function vimeoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname === "vimeo.com" || parsed.hostname === "www.vimeo.com") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && /^\d+$/.test(id) ? id : null;
    }
    if (parsed.hostname === "player.vimeo.com") {
      const id = parsed.pathname.split("/").filter(Boolean)[1];
      return id && /^\d+$/.test(id) ? id : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function noteHtmlFromPaste(item: PasteItem): string | undefined {
  const text = item.text ?? "";
  if (!text) return undefined;
  const mime = item.mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime === "text/markdown") return markdownToHtml(text);
  const guess = guessText(text);
  if (guess.kind === "markdown") return markdownToHtml(text);
  if (guess.kind === "html") return sanitizeHtml(text);
  if (guess.kind === "url") return undefined;
  const htmlVariant = item.variants.find((variant) => variant.key === "html");
  if (guess.kind === "text" && htmlVariant) {
    return `<p>${escapeText(text)}</p>`;
  }
  if (guess.kind === "json" && guess.formatted) {
    return `<pre><code>${escapeText(guess.formatted)}</code></pre>`;
  }
  return `<p>${escapeText(text).replace(/\n/g, "<br>")}</p>`;
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
