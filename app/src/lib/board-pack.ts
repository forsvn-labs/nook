import { getGuestBlob, putGuestBlob } from "./guest-blobs";
import type { CanvasGroup } from "./group-store";
import type { CanvasViewport } from "./canvas-store";
import type { NoteData } from "./note-context";
import type { CardFields } from "./card-fields";
import { DEFAULT_CANVAS, DEFAULT_NOTE_HEIGHT, DEFAULT_NOTE_WIDTH } from "./constants";
import { triggerDownload } from "./card-export";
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
  board: { name: string };
  viewport: CanvasViewport;
  groups: CanvasGroup[];
  notes: BoardPackNote[];
}

export function isBoardPack(value: unknown): value is BoardPack {
  if (value === null || Object.prototype.toString.call(value) !== "[object Object]") return false;
  // SAFETY: JSON.parse of a Nook file yields a plain object; remaining checks decode its fields.
  const raw = value as {
    format: unknown;
    version: unknown;
    notes: unknown;
    groups: unknown;
    board: unknown;
  };
  if (raw.format !== BOARD_PACK_FORMAT) return false;
  if (raw.version !== BOARD_PACK_VERSION) return false;
  if (!Array.isArray(raw.notes) || !Array.isArray(raw.groups)) return false;
  if (raw.board === null || Object.prototype.toString.call(raw.board) !== "[object Object]") return false;
  // SAFETY: board passed the object tag check.
  const board = raw.board as { name: unknown };
  if (Object.prototype.toString.call(board.name) !== "[object String]") return false;
  for (const note of raw.notes) {
    if (note === null || Object.prototype.toString.call(note) !== "[object Object]") return false;
    // SAFETY: each note passed the object tag check.
    const packed = note as {
      id: unknown;
      title: unknown;
      color: unknown;
      x: unknown;
      y: unknown;
      width: unknown;
      height: unknown;
      zIndex: unknown;
      createdAt: unknown;
    };
    if (Object.prototype.toString.call(packed.id) !== "[object String]") return false;
    if (Object.prototype.toString.call(packed.title) !== "[object String]") return false;
    if (Object.prototype.toString.call(packed.color) !== "[object String]") return false;
    if (Object.prototype.toString.call(packed.x) !== "[object Number]" || !Number.isFinite(Number(packed.x))) return false;
    if (Object.prototype.toString.call(packed.y) !== "[object Number]" || !Number.isFinite(Number(packed.y))) return false;
    if (Object.prototype.toString.call(packed.width) !== "[object Number]" || !Number.isFinite(Number(packed.width))) return false;
    if (Object.prototype.toString.call(packed.height) !== "[object Number]" || !Number.isFinite(Number(packed.height))) return false;
    if (Object.prototype.toString.call(packed.zIndex) !== "[object Number]" || !Number.isFinite(Number(packed.zIndex))) return false;
    if (Object.prototype.toString.call(packed.createdAt) !== "[object Number]" || !Number.isFinite(Number(packed.createdAt))) return false;
  }
  for (const group of raw.groups) {
    if (group === null || Object.prototype.toString.call(group) !== "[object Object]") return false;
    // SAFETY: each group passed the object tag check.
    const packed = group as {
      id: unknown;
      title: unknown;
      x: unknown;
      y: unknown;
      width: unknown;
      height: unknown;
      noteIds: unknown;
    };
    if (Object.prototype.toString.call(packed.id) !== "[object String]") return false;
    if (Object.prototype.toString.call(packed.title) !== "[object String]") return false;
    if (Object.prototype.toString.call(packed.x) !== "[object Number]" || !Number.isFinite(Number(packed.x))) return false;
    if (Object.prototype.toString.call(packed.y) !== "[object Number]" || !Number.isFinite(Number(packed.y))) return false;
    if (Object.prototype.toString.call(packed.width) !== "[object Number]" || !Number.isFinite(Number(packed.width))) return false;
    if (Object.prototype.toString.call(packed.height) !== "[object Number]" || !Number.isFinite(Number(packed.height))) return false;
    if (!Array.isArray(packed.noteIds)) return false;
    for (const noteId of packed.noteIds) {
      if (Object.prototype.toString.call(noteId) !== "[object String]") return false;
    }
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
  if (note.mime) fields.mime = note.mime;
  if (note.fileName) fields.fileName = note.fileName;
  if (note.fileSize !== undefined) fields.fileSize = note.fileSize;
  if (note.storageId) fields.storageId = note.storageId;
  if (note.href) fields.href = note.href;
  if (note.htmlAlt) fields.htmlAlt = note.htmlAlt;
  if (note.unfurlTitle) fields.unfurlTitle = note.unfurlTitle;
  if (note.unfurlDescription) fields.unfurlDescription = note.unfurlDescription;
  if (note.unfurlImage) fields.unfurlImage = note.unfurlImage;
  if (note.unfurlFavicon) fields.unfurlFavicon = note.unfurlFavicon;
  if (note.aspectRatio !== undefined) fields.aspectRatio = note.aspectRatio;
  if (note.textPreview) fields.textPreview = note.textPreview;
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
  notes: NoteData[];
  groups: CanvasGroup[];
  viewport: CanvasViewport;
}): Promise<BoardPack> {
  const notes: BoardPackNote[] = [];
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
    const blob = await getGuestBlob(note._id);
    if (blob && blob.size > 0) {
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
    board: { name: input.name.trim() || "Nook" },
    viewport: input.viewport,
    groups: input.groups,
    notes,
  };
}

export function parseBoardPack(raw: string): BoardPack {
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
  const stem = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "nook";
  return `${stem}${BOARD_PACK_EXT}`;
}

export function downloadBoardPack(pack: BoardPack): boolean {
  const body = JSON.stringify(pack);
  return triggerDownload(packFilename(pack.board.name), new Blob([body], { type: "application/json" }));
}

export async function shareBoardPack(pack: BoardPack): Promise<"shared" | "downloaded" | "failed"> {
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
      if (error instanceof DOMException && error.name === "AbortError") return "failed";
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
      title: packed.title || "untitled",
      description: packed.description,
      color: packed.color || "yellow",
      x: packed.x + offsetX,
      y: packed.y + offsetY,
      width: packed.width || DEFAULT_NOTE_WIDTH,
      height: packed.height || DEFAULT_NOTE_HEIGHT,
      zIndex: packed.zIndex || notes.length + 1,
      trashed: false,
      ...packed.fields,
    });
    if (packed.blob?.dataUrl) {
      const blob = dataUrlToBlob(packed.blob.dataUrl, packed.blob.mime);
      if (blob) blobs.push({ id, blob });
    }
  }

  const groups = pack.groups.map((group) => ({
    ...group,
    id: crypto.randomUUID(),
    x: group.x + offsetX,
    y: group.y + offsetY,
    noteIds: group.noteIds.map((oldId) => idMap.get(oldId)).filter((id): id is string => Boolean(id)),
  }));

  return {
    notes,
    groups,
    viewport: pack.viewport && Number.isFinite(pack.viewport.zoom)
      ? pack.viewport
      : { ...DEFAULT_CANVAS },
    skipped,
    blobs,
  };
}

export async function persistImportedBlobs(blobs: Array<{ id: string; blob: Blob }>): Promise<void> {
  for (const entry of blobs) {
    await putGuestBlob(entry.id, entry.blob);
  }
}
