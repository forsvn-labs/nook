import { GUEST_BOARD_ID } from "./guest-store";
import type { NoteData } from "./note-context";
import { api } from "../../convex/_generated/api";
import type { FunctionArgs } from "convex/server";
import type { Id } from "../../convex/_generated/dataModel";
import { getGuestBlob, hasGuestBlobs } from "./guest-blobs";
import { uploadBlobToConvex } from "./ingest/preview";

export type GuestMigrationOutcome = "imported" | "not-imported" | "failed" | "skipped";

export function applyGuestMigrationOutcome(
  outcome: GuestMigrationOutcome,
  clearGuestNotes: () => void,
) {
  if (outcome === "imported") clearGuestNotes();
}

export function buildGuestImportPayload(
  notes: NoteData[],
): FunctionArgs<typeof api.migration.importLocalData> {
  return {
    boards: [{ localId: GUEST_BOARD_ID, name: "Welcome", creationTime: Date.now() }],
    notes: notes
      .filter((note) => !note.trashed)
      .map((note) => ({
        localBoardId: GUEST_BOARD_ID,
        title: note.title,
        description: note.description,
        color: note.color,
        x: note.x,
        y: note.y,
        width: note.width,
        height: note.height,
        zIndex: note.zIndex,
        trashed: false,
        kind: note.kind,
        mime: note.mime,
        fileName: note.fileName,
        fileSize: note.fileSize,
        // SAFETY: guest notes only carry a storage id after a successful Convex upload.
        storageId: note.storageId as Id<"_storage"> | undefined,
        href: note.href,
        htmlAlt: note.htmlAlt,
        unfurlTitle: note.unfurlTitle,
        unfurlDescription: note.unfurlDescription,
        unfurlImage: note.unfurlImage,
        unfurlFavicon: note.unfurlFavicon,
        aspectRatio: note.aspectRatio,
        textPreview: note.textPreview,
      })),
  };
}

export async function withUploadedGuestBlobs(
  notes: NoteData[],
  generateUploadUrl: () => Promise<string>,
  claim?: (storageId: string) => Promise<void>,
): Promise<NoteData[]> {
  // Legacy text cards can have bytes. Only skip per-card reads for an empty store.
  if (
    notes.length > 1 &&
    notes.every(
      (note) =>
        !note.trashed && !note.storageId && (note.kind === undefined || note.kind === "note"),
    ) &&
    !(await hasGuestBlobs())
  )
    return notes.slice();

  const next: NoteData[] = [];
  for (const note of notes) {
    if (note.trashed || note.storageId) {
      next.push(note);
      continue;
    }
    const blob = await getGuestBlob(note._id);
    if (!blob) {
      if (note.kind && ["image", "video", "audio", "document"].includes(note.kind)) {
        throw new Error(
          "Original media is missing. Browser cards were kept; restore the file before syncing.",
        );
      }
      next.push(note);
      continue;
    }
    const url = await generateUploadUrl();
    const storageId = await uploadBlobToConvex(url, blob);
    if (claim) await claim(storageId);
    next.push({ ...note, storageId });
  }
  return next;
}
