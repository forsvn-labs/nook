import { getGuestBlob } from "./guest-blobs";
import { peekPreviewUrl } from "./ingest/preview";
import {
  cardKindOrNote,
  extForMime,
  extFromName,
  isImageMime,
  sanitizeFileStem,
  timestampName,
} from "./ingest";
import type { CardKind } from "./ingest";
import { DEFAULT_NOTE_TITLE } from "./constants";
import { htmlToMarkdown, stripHtml } from "./utils";
import type { Id } from "../../convex/_generated/dataModel";

export interface CardExportInput {
  _id: string;
  title: string;
  description?: string;
  kind?: CardKind;
  mime?: string;
  fileName?: string;
  href?: string;
  htmlAlt?: string;
  unfurlTitle?: string;
  unfurlDescription?: string;
  textPreview?: string;
  storageId?: string;
}

export interface DownloadPlan {
  filename: string;
  mime: string;
  textBody: string;
  needsBytes: boolean;
}

export interface ClipboardPlan {
  text: string;
  markdown: string;
  url: string | null;
  prefersImage: boolean;
  prefersFile: boolean;
}

export interface CardExportPayload {
  card: CardExportInput;
  blob: Blob | null;
}

function kindOf(card: CardExportInput): CardKind {
  return cardKindOrNote(card.kind);
}

function titleOf(card: CardExportInput): string {
  const title = card.title.trim();
  if (!title || title === DEFAULT_NOTE_TITLE) return "";
  return title;
}

function htmlSource(card: CardExportInput): string {
  return card.description || card.htmlAlt || "";
}

function markdownFromHtml(html: string): string {
  if (!html) return "";
  if (typeof HTMLElement === "undefined") return stripHtml(html);
  return htmlToMarkdown(html);
}

export function cardNeedsBytes(kind: CardKind): boolean {
  return kind === "image" || kind === "video" || kind === "audio" || kind === "document";
}

export function plainTextForCard(card: CardExportInput): string {
  const kind = kindOf(card);
  if (kind === "link") return (card.href ?? card.title).trim();
  if (kind === "data") {
    return (card.textPreview || stripHtml(card.description ?? "") || card.title).trim();
  }
  if (kind === "note") {
    const body = stripHtml(htmlSource(card));
    const title = titleOf(card);
    if (title && body) return `${title}\n\n${body}`;
    return body || title || card.title;
  }
  return (card.fileName || titleOf(card) || card.href || card.title).trim();
}

export function markdownForCard(card: CardExportInput): string {
  const kind = kindOf(card);
  const title = titleOf(card) || card.fileName || card.title;
  if (kind === "link") {
    const href = (card.href ?? card.title).trim();
    const label = card.unfurlTitle || titleOf(card) || href;
    const extra = card.unfurlDescription ? `\n\n${card.unfurlDescription}` : "";
    return `[${label}](${href})${extra}`;
  }
  if (kind === "note") {
    const body = markdownFromHtml(htmlSource(card));
    const heading = titleOf(card);
    if (heading && body) return `# ${heading}\n\n${body}`;
    return body || heading || card.title;
  }
  if (kind === "data") {
    const body = card.textPreview || plainTextForCard(card);
    const fence = extForMime(card.mime ?? "text/plain");
    return `\`\`\`${fence}\n${body}\n\`\`\``;
  }
  if (kind === "image") {
    const name = card.fileName || title;
    return `![${name}](${card.fileName || name})`;
  }
  return title;
}

export function markdownForCards(cards: CardExportInput[]): string {
  return cards.map((card) => markdownForCard(card)).join("\n\n---\n\n");
}

export function clipboardPlanForCard(card: CardExportInput): ClipboardPlan {
  const kind = kindOf(card);
  const text = plainTextForCard(card);
  const markdown = markdownForCard(card);
  const url = kind === "link" ? (card.href ?? card.title).trim() : null;
  return {
    text: kind === "note" ? markdown || text : text,
    markdown,
    url,
    prefersImage: kind === "image",
    prefersFile: kind === "video" || kind === "audio" || kind === "document" || kind === "data",
  };
}

function defaultExtForKind(kind: CardKind, mime: string): string {
  if (mime) {
    const fromMime = extForMime(mime);
    if (fromMime && fromMime !== "bin") return fromMime;
  }
  switch (kind) {
    case "note":
    case "link":
      return "md";
    case "image":
      return "png";
    case "video":
      return "mp4";
    case "audio":
      return "mp3";
    case "document":
      return "pdf";
    case "data":
      return "txt";
  }
}

function defaultMimeForKind(kind: CardKind, mime: string): string {
  if (mime) return mime.split(";")[0]?.trim() || mime;
  switch (kind) {
    case "note":
    case "link":
      return "text/markdown";
    case "image":
      return "image/png";
    case "video":
      return "video/mp4";
    case "audio":
      return "audio/mpeg";
    case "document":
      return "application/pdf";
    case "data":
      return "text/plain";
  }
}

export function downloadPlanForCard(card: CardExportInput): DownloadPlan {
  const kind = kindOf(card);
  const mime = defaultMimeForKind(kind, card.mime ?? "");
  const ext =
    card.fileName && extFromName(card.fileName)
      ? extFromName(card.fileName)
      : defaultExtForKind(kind, mime);
  const rawStem =
    card.fileName || titleOf(card) || timestampName("nook", ext).replace(`.${ext}`, "");
  const stem = sanitizeFileStem(rawStem);
  const filename = extFromName(stem) === ext ? stem : `${stem.replace(/\.[^.]+$/, "")}.${ext}`;
  const textBody =
    kind === "link" || kind === "note"
      ? markdownForCard(card)
      : kind === "data"
        ? card.textPreview || plainTextForCard(card)
        : plainTextForCard(card);
  return {
    filename,
    mime: kind === "note" || kind === "link" ? "text/markdown" : mime,
    textBody,
    needsBytes: cardNeedsBytes(kind),
  };
}

export function downloadBlobForCard(plan: DownloadPlan, blob: Blob | null): Blob {
  if (blob && blob.size > 0) return blob;
  return new Blob([plan.textBody], { type: plan.mime || "text/plain" });
}

export async function resolveCardBlob(
  card: CardExportInput,
  mediaSrc: string | null,
): Promise<Blob | null> {
  const guest = await getGuestBlob(card._id);
  if (guest) return guest;
  const peek = peekPreviewUrl(card._id);
  const src = mediaSrc || peek;
  if (src) {
    try {
      const response = await fetch(src);
      if (response.ok) return await response.blob();
    } catch {
      /* fall through */
    }
  }
  if (card.storageId) {
    try {
      const [{ convex }, { api }] = await Promise.all([
        import("./convex"),
        import("../../convex/_generated/api"),
      ]);
      if (!convex) return null;
      // SAFETY: signed-in media ids are Convex _storage ids minted after upload.
      const storageId = card.storageId as Id<"_storage">;
      const url = await convex.query(api.files.getUrl, { storageId });
      if (url) {
        const response = await fetch(url);
        if (response.ok) return await response.blob();
      }
    } catch {
      return null;
    }
  }
  return null;
}

function clipboardAvailable(): boolean {
  return typeof navigator !== "undefined" && !!navigator.clipboard;
}

async function writeText(text: string): Promise<boolean> {
  if (!clipboardAvailable() || !navigator.clipboard.writeText) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function pngForClipboard(blob: Blob): Promise<Blob | null> {
  const type = blob.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (type === "image/png") return blob;
  if (!isImageMime(type) || type === "image/svg+xml") return null;
  if (typeof createImageBitmap === "undefined") return null;
  if (typeof document === "undefined") return null;
  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0);
    const png = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((next) => resolve(next), "image/png");
    });
    bitmap.close();
    return png;
  } catch {
    return null;
  }
}

async function writeClipboardItem(item: ClipboardItem): Promise<boolean> {
  if (!clipboardAvailable() || !navigator.clipboard.write) return false;
  try {
    await navigator.clipboard.write([item]);
    return true;
  } catch {
    return false;
  }
}

export async function copyCardToClipboard(
  card: CardExportInput,
  blob: Blob | null,
): Promise<boolean> {
  const plan = clipboardPlanForCard(card);
  if (plan.prefersImage && blob) {
    const png = await pngForClipboard(blob);
    if (png && typeof ClipboardItem !== "undefined") {
      const imageItem = new ClipboardItem({ "image/png": png });
      if (await writeClipboardItem(imageItem)) return true;
    }
    if (blob.type === "image/svg+xml") {
      const svgText = await blob.text();
      if (await writeText(svgText)) return true;
    }
  }
  if (plan.prefersFile && blob && blob.type && typeof ClipboardItem !== "undefined") {
    const fileItem = new ClipboardItem({ [blob.type]: blob });
    if (await writeClipboardItem(fileItem)) return true;
  }
  const text = plan.url || plan.text;
  return writeText(text);
}

export async function copyCardsToClipboard(cards: CardExportInput[]): Promise<boolean> {
  if (cards.length === 0) return false;
  if (cards.length > 1) return writeText(markdownForCards(cards));
  const [card] = cards;
  return copyCardToClipboard(card, await resolveCardBlob(card, null));
}

export function triggerDownload(filename: string, blob: Blob): boolean {
  if (typeof document === "undefined") return false;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export function saveCardToFile(card: CardExportInput, blob: Blob | null): boolean {
  const plan = downloadPlanForCard(card);
  if (plan.needsBytes && (!blob || blob.size === 0)) return false;
  const file = downloadBlobForCard(plan, blob);
  return triggerDownload(plan.filename, file);
}

export function saveCardsToFiles(payloads: CardExportPayload[]): number {
  let saved = 0;
  for (const payload of payloads) {
    if (saveCardToFile(payload.card, payload.blob)) saved += 1;
  }
  return saved;
}

export async function payloadsForCards(
  cards: CardExportInput[],
  mediaSrcById?: Map<string, string | null>,
): Promise<CardExportPayload[]> {
  const payloads: CardExportPayload[] = [];
  for (const card of cards) {
    const src = mediaSrcById?.get(card._id) ?? null;
    payloads.push({ card, blob: await resolveCardBlob(card, src) });
  }
  return payloads;
}
