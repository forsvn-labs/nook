import { getGuestBlob, putGuestBlobs } from "./guest-blobs";
import type { CanvasGroup } from "./group-store";
import type { CanvasViewport } from "./canvas-store";
import type { NoteData } from "./note-context";
import { CARD_FIELD_KEYS, type CardFields } from "./card-fields";
import { isCardKind } from "./ingest/kinds";
import { blobCapForMime } from "./ingest/sizes";
import { clampZoom } from "./canvas-viewport";
import { DEFAULT_CANVAS, DEFAULT_NOTE_HEIGHT, DEFAULT_NOTE_WIDTH } from "./constants";
import { cardNeedsBytes, triggerDownload } from "./card-export";
import { GUEST_NOTE_LIMIT } from "./guest-store";

export const BOARD_PACK_FORMAT = "nook.board";
export const BOARD_PACK_VERSION = 1;
export const BOARD_PACK_EXT = ".nook.json";

export interface BoardPackNote {
  id: string;
  title: string;
  description?: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  createdAt: number;
  fields: CardFields;
  blob?: {
    mime: string;
    fileName?: string;
    dataUrl: string;
  };
}

export interface BoardPack {
  format: typeof BOARD_PACK_FORMAT;
  version: number;
  exportedAt: string;
  board: { name: string; themeId?: string };
  viewport: CanvasViewport;
  groups: CanvasGroup[];
  notes: BoardPackNote[];
}

export const MAX_BOARD_PACK_BYTES = 128 * 1024 * 1024;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isJsonObject(value: unknown): value is object {
  return value !== null && Object.prototype.toString.call(value) === "[object Object]";
}

function isString(value: unknown): value is string {
  return Object.prototype.toString.call(value) === "[object String]";
}

function isCardFields(value: unknown): value is CardFields {
  if (!isJsonObject(value)) return false;
  for (const key of Object.keys(value)) {
    if (!CARD_FIELD_KEYS.some((allowed) => allowed === key)) return false;
  }
  // SAFETY: only known card fields remain; validate every value before use.
  const fields = value as CardFields;
  for (const key of CARD_FIELD_KEYS) {
    const field = fields[key];
    if (field === undefined) continue;
    if (key === "fileSize") {
      if (!Number.isFinite(field) || Number(field) < 0) return false;
    } else if (key === "aspectRatio") {
      if (!Number.isFinite(field) || Number(field) <= 0) return false;
    } else if (!isString(field)) return false;
  }
  if (fields.kind !== undefined && !isCardKind(fields.kind)) return false;
  for (const url of [fields.href, fields.unfurlImage, fields.unfurlFavicon]) {
    if (url && !isHttpUrl(url)) return false;
  }
  return true;
}

export function isBoardPack(value: unknown): value is BoardPack {
  if (!isJsonObject(value)) return false;
  // SAFETY: this is the JSON boundary; all required fields are checked below.
  const raw = value as BoardPack;
  if (raw.format !== BOARD_PACK_FORMAT || raw.version !== BOARD_PACK_VERSION) return false;
  if (!isString(raw.exportedAt)) return false;
  if (!raw.board || !isString(raw.board.name)) return false;
  if (raw.board.themeId !== undefined && !isString(raw.board.themeId)) return false;
  if (!Array.isArray(raw.notes) || !Array.isArray(raw.groups)) return false;
  const viewport = raw.viewport;
  if (
    !viewport ||
    !Number.isFinite(viewport.panX) ||
    !Number.isFinite(viewport.panY) ||
    !Number.isFinite(viewport.zoom) ||
    viewport.zoom <= 0
  )
    return false;
  const ids = new Set<string>();
  for (const note of raw.notes) {
    if (!note || !isString(note.id) || !note.id || ids.has(note.id)) return false;
    ids.add(note.id);
    if (!isString(note.title) || !isString(note.color)) return false;
    if (note.description !== undefined && !isString(note.description)) return false;
    if (
      ![note.x, note.y, note.width, note.height, note.zIndex, note.createdAt].every(Number.isFinite)
    )
      return false;
    if (note.width <= 0 || note.height <= 0 || !isCardFields(note.fields)) return false;
    if (note.fields.kind === "link" && !isHttpUrl(note.fields.href || note.title)) return false;
    if (note.blob !== undefined) {
      if (!note.blob || !isString(note.blob.mime) || !isString(note.blob.dataUrl)) return false;
      if (note.blob.fileName !== undefined && !isString(note.blob.fileName)) return false;
      if (!note.blob.dataUrl.startsWith("data:")) return false;
    }
  }
  const groupIds = new Set<string>();
  for (const group of raw.groups) {
    if (!group || !isString(group.id) || groupIds.has(group.id) || !isString(group.title))
      return false;
    groupIds.add(group.id);
    if (![group.x, group.y, group.width, group.height].every(Number.isFinite)) return false;
    if (group.width <= 0 || group.height <= 0 || !Array.isArray(group.noteIds)) return false;
    if (!group.noteIds.every((id) => isString(id))) return false;
  }
  return true;
}

export function fileLooksLikeBoardPack(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith(".nook.json") || name.endsWith(".nook");
}

function fieldsFromNote(note: NoteData): CardFields {
  const fields: CardFields = {};
  if (note.kind) fields.kind = note.kind;
  if (note.mime !== undefined) fields.mime = note.mime;
  if (note.fileName !== undefined) fields.fileName = note.fileName;
  if (note.fileSize !== undefined) fields.fileSize = note.fileSize;
  if (note.href !== undefined) fields.href = note.href;
  if (note.htmlAlt !== undefined) fields.htmlAlt = note.htmlAlt;
  if (note.unfurlTitle !== undefined) fields.unfurlTitle = note.unfurlTitle;
  if (note.unfurlDescription !== undefined) fields.unfurlDescription = note.unfurlDescription;
  if (note.unfurlImage !== undefined) fields.unfurlImage = note.unfurlImage;
  if (note.unfurlFavicon !== undefined) fields.unfurlFavicon = note.unfurlFavicon;
  if (note.aspectRatio !== undefined) fields.aspectRatio = note.aspectRatio;
  if (note.textPreview !== undefined) fields.textPreview = note.textPreview;
  return fields;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string, mime: string): Blob | null {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl);
  if (!match) return null;
  const type = match[1] || mime || "application/octet-stream";
  const payload = match[3] ?? "";
  try {
    if (match[2]) {
      if (Uint8Array.fromBase64) return new Blob([Uint8Array.fromBase64(payload)], { type });
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      return new Blob([bytes], { type });
    }
    return new Blob([decodeURIComponent(payload)], { type });
  } catch {
    return null;
  }
}

export async function buildBoardPack(input: {
  name: string;
  themeId?: string;
  notes: NoteData[];
  groups: CanvasGroup[];
  viewport: CanvasViewport;
}): Promise<BoardPack> {
  const notes: BoardPackNote[] = [];
  const media = input.notes.filter(
    (note) => !note.trashed && (cardNeedsBytes(note.kind ?? "note") || note.kind === "data"),
  );
  // Issue reads together so the store can serve the board in one transaction.
  const blobs = new Map(
    await Promise.all(media.map(async (note) => [note._id, await getGuestBlob(note._id)] as const)),
  );
  for (const note of input.notes) {
    if (note.trashed) continue;
    const packed: BoardPackNote = {
      id: note._id,
      title: note.title,
      description: note.description,
      color: note.color,
      x: note.x,
      y: note.y,
      width: note.width || DEFAULT_NOTE_WIDTH,
      height: note.height || DEFAULT_NOTE_HEIGHT,
      zIndex: note.zIndex,
      createdAt: note._creationTime,
      fields: fieldsFromNote(note),
    };
    // Plain notes and links carry their content in JSON, so avoid opening a
    // media database for each of up to 50 text cards.
    const kind = note.kind ?? "note";
    const blob = blobs.get(note._id) ?? null;
    if (!blob && cardNeedsBytes(kind))
      throw new Error("Original media is missing. This board cannot be exported safely.");
    if (blob) {
      packed.blob = {
        mime: blob.type || note.mime || "application/octet-stream",
        fileName: note.fileName,
        dataUrl: await blobToDataUrl(blob),
      };
    }
    notes.push(packed);
  }
  return {
    format: BOARD_PACK_FORMAT,
    version: BOARD_PACK_VERSION,
    exportedAt: new Date().toISOString(),
    board: { name: input.name.trim() || "Nook", ...(input.themeId && { themeId: input.themeId }) },
    viewport: input.viewport,
    groups: input.groups,
    notes,
  };
}

export function parseBoardPack(raw: string): BoardPack {
  if (new TextEncoder().encode(raw).byteLength > MAX_BOARD_PACK_BYTES) {
    throw new Error("That Nook board is too large (128 MB maximum).");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("That file isn’t a Nook board.");
  }
  if (!isBoardPack(parsed)) {
    throw new Error("That file isn’t a Nook board.");
  }
  return parsed;
}

export function packFilename(name: string): string {
  const stem =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "nook";
  return `${stem}${BOARD_PACK_EXT}`;
}

export function downloadBoardPack(pack: BoardPack): boolean {
  const body = JSON.stringify(pack);
  return triggerDownload(
    packFilename(pack.board.name),
    new Blob([body], { type: "application/json" }),
  );
}

export async function shareBoardPack(
  pack: BoardPack,
): Promise<"shared" | "downloaded" | "cancelled" | "failed"> {
  const body = JSON.stringify(pack);
  const file = new File([body], packFilename(pack.board.name), { type: "application/json" });
  if ("share" in navigator && "canShare" in navigator) {
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: pack.board.name,
          text: "A Nook board you can open in another browser.",
        });
        return "shared";
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  return downloadBoardPack(pack) ? "downloaded" : "failed";
}

export interface ImportedBoard {
  notes: NoteData[];
  groups: CanvasGroup[];
  viewport: CanvasViewport;
  skipped: number;
  blobs: Array<{ id: string; blob: Blob }>;
}

export function materializeBoardPack(
  pack: BoardPack,
  boardId: string,
  options: { offsetX?: number; offsetY?: number; existingCount?: number } = {},
): ImportedBoard {
  const offsetX = options.offsetX ?? 0;
  const offsetY = options.offsetY ?? 0;
  const room = Math.max(0, GUEST_NOTE_LIMIT - (options.existingCount ?? 0));
  const idMap = new Map<string, string>();
  const notes: NoteData[] = [];
  const blobs: Array<{ id: string; blob: Blob }> = [];
  let skipped = 0;

  for (const packed of pack.notes) {
    if (notes.length >= room) {
      skipped += 1;
      continue;
    }
    const id = crypto.randomUUID();
    idMap.set(packed.id, id);
    notes.push({
      _id: id,
      _creationTime: Number.isFinite(packed.createdAt) ? packed.createdAt : Date.now(),
      userId: "guest",
      boardId,
      title: packed.title,
      description: packed.description,
      color: packed.color || "yellow",
      x: packed.x + offsetX,
      y: packed.y + offsetY,
      width: packed.width || DEFAULT_NOTE_WIDTH,
      height: packed.height || DEFAULT_NOTE_HEIGHT,
      zIndex: packed.zIndex,
      trashed: false,
      ...packed.fields,
      storageId: undefined,
    });
    if (packed.blob) {
      const blob = dataUrlToBlob(packed.blob.dataUrl, packed.blob.mime);
      if (!blob) throw new Error("That Nook board contains an unreadable file.");
      if (blob.size > blobCapForMime(blob.type))
        throw new Error("A file in that Nook board exceeds its size limit.");
      // The data URL determines the real browser Blob type. An imported label
      // must not turn HTML bytes into a same-origin PDF preview.
      notes[notes.length - 1].mime = blob.type;
      blobs.push({ id, blob });
    }
  }

  const groups = pack.groups.map((group) => ({
    ...group,
    id: crypto.randomUUID(),
    x: group.x + offsetX,
    y: group.y + offsetY,
    noteIds: group.noteIds
      .map((oldId) => idMap.get(oldId))
      .filter((id): id is string => Boolean(id)),
  }));

  return {
    notes,
    groups,
    viewport:
      pack.viewport && Number.isFinite(pack.viewport.zoom)
        ? { ...pack.viewport, zoom: clampZoom(pack.viewport.zoom) }
        : { ...DEFAULT_CANVAS },
    skipped,
    blobs,
  };
}

export async function persistImportedBlobs(
  blobs: Array<{ id: string; blob: Blob }>,
): Promise<void> {
  await putGuestBlobs(blobs);
}
