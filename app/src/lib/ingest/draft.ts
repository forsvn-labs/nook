import { guessText, hasMarkdownTable, isMermaidSource } from "./guess";
import type { CardKind } from "./kinds";
import { isAudioMime, isImageMime, isVideoMime, labelForMime } from "./mime";
import { blobCapForMime, sizeRefusalMessage } from "./sizes";
import {
  isDirectFileUrl,
  itemFromPlainAndHtml,
  kindFromGuess,
  kindFromMime,
  noteHtmlFromPaste,
  type PasteItem,
} from "./clipboard";
import { csvFromHtmlTable, sanitizeHtml } from "./html";

export const DEFAULT_NOTE_SIZE = { width: 240, height: 240 } as const;
export const DEFAULT_IMAGE_WIDTH = 320;
export const MAX_IMAGE_WIDTH = 480;
export const DEFAULT_VIDEO_WIDTH = 360;
export const DEFAULT_LINK_SIZE = { width: 280, height: 168 } as const;
export const DEFAULT_DOCUMENT_SIZE = { width: 260, height: 148 } as const;
export const DEFAULT_AUDIO_SIZE = { width: 280, height: 96 } as const;
export const DEFAULT_DATA_SIZE = { width: 280, height: 200 } as const;

export const CARD_STAGGER_PX = 28;

export interface CardDraft {
  kind: CardKind;
  title: string;
  description?: string;
  mime: string;
  fileName: string;
  fileSize: number;
  href?: string;
  htmlAlt?: string;
  textPreview?: string;
  blob?: Blob;
  width: number;
  height: number;
  color: string;
  fetchable?: boolean;
  aspectRatio?: number;
}

export type DraftResult = { ok: true; draft: CardDraft } | { ok: false; reason: string };

export interface CardSize {
  width: number;
  height: number;
}

export interface CanvasPoint {
  x: number;
  y: number;
}

export function sizeForKind(kind: CardKind, aspectRatio?: number): CardSize {
  switch (kind) {
    case "image": {
      const ratio = aspectRatio && aspectRatio > 0 ? aspectRatio : 4 / 3;
      let width = DEFAULT_IMAGE_WIDTH;
      let height = Math.round(width / ratio);
      if (height > 480) {
        height = 480;
        width = Math.round(height * ratio);
      }
      if (width > MAX_IMAGE_WIDTH) {
        width = MAX_IMAGE_WIDTH;
        height = Math.round(width / ratio);
      }
      return {
        width: Math.min(MAX_IMAGE_WIDTH, Math.max(160, width)),
        height: Math.min(480, Math.max(160, height)),
      };
    }
    case "video":
      return { width: DEFAULT_VIDEO_WIDTH, height: Math.round((DEFAULT_VIDEO_WIDTH * 9) / 16) };
    case "audio":
      return { width: DEFAULT_AUDIO_SIZE.width, height: DEFAULT_AUDIO_SIZE.height };
    case "link":
      return { width: DEFAULT_LINK_SIZE.width, height: DEFAULT_LINK_SIZE.height };
    case "document":
      return { width: DEFAULT_DOCUMENT_SIZE.width, height: DEFAULT_DOCUMENT_SIZE.height };
    case "data":
      return { width: DEFAULT_DATA_SIZE.width, height: DEFAULT_DATA_SIZE.height };
    default:
      return { width: DEFAULT_NOTE_SIZE.width, height: DEFAULT_NOTE_SIZE.height };
  }
}

export function hoverKindFromMime(mime: string): CardKind | "file" {
  if (isImageMime(mime)) return "image";
  if (isVideoMime(mime)) return "video";
  if (isAudioMime(mime)) return "audio";
  if (mime === "text/uri-list") return "link";
  return "file";
}

export function hoverKindFromTransfer(data: DataTransfer | null): CardKind | "file" {
  if (!data) return "file";
  const items = Array.from(data.items ?? []);
  const fileType = items.find((item) => item.kind === "file")?.type;
  if (fileType) return hoverKindFromMime(fileType);
  const types = Array.from(data.types ?? []);
  if (types.includes("text/uri-list") || items.some((item) => item.type === "text/uri-list")) {
    return "link";
  }
  const mime = types.find((type) => type.includes("/")) ?? "";
  return hoverKindFromMime(mime);
}

export function draftFromPasteItem(item: PasteItem, aspectRatio?: number): DraftResult {
  const cap = blobCapForMime(item.mime);
  if (item.blob.size > cap) {
    return { ok: false, reason: sizeRefusalMessage(item.mime, item.blob.size) };
  }
  const guess = item.text ? guessText(item.text) : null;
  let kind: CardKind = item.href
    ? "link"
    : kindFromMime(item.mime, guess ? kindFromGuess(guess) : undefined);
  if (kind === "note" && item.blob.size > 0 && (item.text === null || item.blob.size > 100_000)) {
    kind = "document";
  }
  // Formatting can exceed the server's description limit even for a small file.
  const html = kind === "note" ? noteHtmlFromPaste(item) : undefined;
  if (html && html.length > 100_000) kind = "document";
  const size = sizeForKind(kind, aspectRatio);
  const htmlVariant = item.variants.find((variant) => variant.key === "html");
  const title = titleForItem(item, kind);
  const draft: CardDraft = {
    kind,
    title,
    mime: item.mime,
    fileName: item.name,
    fileSize: item.blob.size,
    width: size.width,
    height: size.height,
    color: kind === "note" ? "yellow" : "default",
  };
  if (item.href) draft.href = item.href;
  if (aspectRatio && aspectRatio > 0) draft.aspectRatio = aspectRatio;
  if (kind === "note") {
    if (html) draft.description = html;
    if (htmlVariant) draft.htmlAlt = sanitizeHtml(htmlVariant.text);
    const csvVariant = item.variants.find((variant) => variant.key === "csv");
    const csv = csvVariant?.text ?? csvFromHtmlTable(htmlVariant?.text ?? "");
    if (csv) draft.textPreview = csv;
  }
  if (kind === "data") {
    const original = item.text ?? "";
    const preview = guess?.formatted ?? original;
    draft.textPreview = preview.slice(0, 20_000);
    draft.description = original.slice(0, 100_000);
    if (item.blob.size > 0) draft.blob = item.blob;
  }
  if (kind === "document" || kind === "image" || kind === "video" || kind === "audio") {
    draft.blob = item.blob;
    if (item.text && kind === "document") draft.textPreview = item.text.slice(0, 4000);
  }
  if (kind === "image" && item.mime === "image/svg+xml" && item.text) {
    draft.blob = item.blob;
  }
  if (kind === "link") {
    draft.fetchable = isDirectFileUrl(item.href ?? item.text ?? "");
    draft.description = item.href ?? item.text ?? "";
  }
  if (kind === "document" && !draft.blob && item.blob.size > 0) {
    draft.blob = item.blob;
  }
  if (kind !== "note" && kind !== "link" && !draft.blob && item.blob.size > 0) {
    draft.blob = item.blob;
  }
  return { ok: true, draft };
}

function titleForItem(item: PasteItem, kind: CardKind): string {
  if (kind === "link") return item.href ?? item.name;
  if (kind === "note") {
    const text = (item.text ?? "").trim();
    if (!text) return "New note";
    const first = text.split(/\r?\n/).find((line) => line.trim()) ?? text;
    if (isMermaidSource(text) || /^(```|~~~)mermaid\s*$/i.test(first)) return "Mermaid diagram";
    if (first.includes("|") && hasMarkdownTable(text.split(/\r?\n/, 2)[1] ?? "")) {
      return first
        .split("|")
        .map((cell) => cell.trim())
        .filter(Boolean)
        .join(" · ")
        .slice(0, 80);
    }
    return first.replace(/^#+\s*/, "").slice(0, 80);
  }
  if (kind === "data") return item.name;
  return item.name || labelForMime(item.mime);
}

export function staggerPoint(x: number, y: number, index: number): CanvasPoint {
  return {
    x: x + index * CARD_STAGGER_PX,
    y: y + index * CARD_STAGGER_PX,
  };
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(
    target.closest("input, textarea, select, [contenteditable='true'], [data-paste-capture]"),
  );
}

export { itemFromPlainAndHtml };
