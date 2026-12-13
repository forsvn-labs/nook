import { useCallback, useEffect, useRef } from "react";
import type { NoteData, NoteActions } from "@/lib/note-context";
import { getLiveViewport, useCanvasStore } from "@/lib/canvas-store";
import { useGroupStore } from "@/lib/group-store";
import {
  buildBoardPack,
  downloadBoardPack,
  fileLooksLikeBoardPack,
  materializeBoardPack,
  MAX_BOARD_PACK_BYTES,
  parseBoardPack,
  persistImportedBlobs,
  shareBoardPack,
} from "@/lib/board-pack";
import { addToast } from "@/lib/toast-store";
import { deleteGuestBlob } from "@/lib/guest-blobs";
import { useGuestStore } from "@/lib/guest-store";
import { readChoice, saveChoice } from "@/themes/preferences";
import { forgetPreviewUrl, rememberPreviewUrl } from "@/lib/ingest/preview";

export function useBoardPack({
  boardId,
  boardName,
  notes,
  isGuest,
  createNote,
  importNotes,
}: {
  boardId: string | null;
  boardName: string;
  notes: NoteData[];
  isGuest: boolean;
  createNote: NoteActions["createNote"];
  importNotes?: NoteActions["importNotes"];
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const importing = useRef(false);
  const context = useRef({ boardId, isGuest, generation: 0, mounted: true });
  if (context.current.boardId !== boardId || context.current.isGuest !== isGuest) {
    context.current = {
      boardId,
      isGuest,
      generation: context.current.generation + 1,
      mounted: true,
    };
  }
  useEffect(() => {
    context.current.mounted = true;
    return () => {
      context.current.mounted = false;
      context.current.generation++;
    };
  }, []);

  const exportPack = useCallback(
    async (share = false) => {
      if (!boardId) return;
      try {
        const pack = await buildBoardPack({
          name: boardName,
          themeId: readChoice(boardId),
          notes,
          groups: useGroupStore.getState().groups,
          viewport: getLiveViewport(),
        });
        if (share) {
          const result = await shareBoardPack(pack);
          if (result === "shared") addToast({ title: "shared this nook", variant: "success" });
          else if (result === "downloaded")
            addToast({ title: "downloaded this nook", variant: "success" });
          else if (result === "failed")
            addToast({ title: "couldn't share just now", variant: "warning" });
          return;
        }
        if (downloadBoardPack(pack))
          addToast({ title: "downloaded this nook", variant: "success" });
        else addToast({ title: "couldn't download just now", variant: "warning" });
      } catch (error) {
        addToast({
          title: error instanceof Error ? error.message : "couldn't pack this nook",
          variant: "warning",
        });
      }
    },
    [boardId, boardName, notes],
  );

  const importPack = useCallback(
    async (file: File) => {
      if (!boardId || importing.current) return;
      importing.current = true;
      const generation = context.current.generation;
      const isCurrent = () => context.current.mounted && context.current.generation === generation;
      let staged: string[] = [];
      try {
        if (file.size > MAX_BOARD_PACK_BYTES)
          throw new Error("That Nook board is too large (128 MB maximum).");
        const raw = await file.text();
        if (!isCurrent()) return;
        const pack = parseBoardPack(raw);
        const existing = (isGuest ? useGuestStore.getState().notes : notes).filter(
          (note) => !note.trashed,
        );
        const imported = materializeBoardPack(pack, boardId, {
          existingCount: existing.length,
          offsetX: existing.length > 0 ? 72 : 0,
          offsetY: existing.length > 0 ? 72 : 0,
        });
        if (imported.notes.length === 0) {
          addToast({ title: "this board is full (50 cards)", variant: "warning" });
          return;
        }

        if (isGuest && importNotes) {
          await persistImportedBlobs(imported.blobs);
          staged = imported.blobs.map((blob) => blob.id);
          if (!isCurrent()) return;
          for (const blob of imported.blobs) rememberPreviewUrl(blob.id, blob.blob);
          await importNotes(imported.notes, isCurrent);
          staged = [];
        } else {
          const idMap = new Map<string, string>();
          for (const note of imported.notes) {
            try {
              const createdId = await createNote({
                boardId,
                title: note.title,
                description: note.description,
                color: note.color,
                x: note.x,
                y: note.y,
                width: note.width,
                height: note.height,
                zIndex: note.zIndex,
                kind: note.kind,
                mime: note.mime,
                fileName: note.fileName,
                fileSize: note.fileSize,
                href: note.href,
                htmlAlt: note.htmlAlt,
                unfurlTitle: note.unfurlTitle,
                unfurlDescription: note.unfurlDescription,
                unfurlImage: note.unfurlImage,
                unfurlFavicon: note.unfurlFavicon,
                aspectRatio: note.aspectRatio,
                textPreview: note.textPreview,
              });
              idMap.set(note._id, createdId);
            } catch (error) {
              if (error instanceof Error && error.message.includes("NoteLimitReached")) break;
              throw error;
            }
          }
          imported.groups = imported.groups.map((group) => ({
            ...group,
            noteIds: group.noteIds
              .map((id) => idMap.get(id))
              .filter((id): id is string => Boolean(id)),
          }));
        }

        if (!isCurrent()) return;
        const current = useGroupStore.getState().groups;
        useGroupStore.getState().replaceGroups([...current, ...imported.groups]);
        if (existing.length === 0) {
          useCanvasStore.getState().setCanvas(imported.viewport);
          if (pack.board.themeId) saveChoice(boardId, pack.board.themeId);
        }
        addToast({
          title:
            imported.skipped > 0
              ? `opened ${imported.notes.length} cards · ${imported.skipped} skipped at the limit`
              : `opened ${imported.notes.length} cards`,
          variant: "success",
        });
      } catch (error) {
        addToast({
          title: error instanceof Error ? error.message : "couldn't open that nook",
          variant: "warning",
        });
      } finally {
        // These IDs were generated for this import and never committed as cards.
        for (const id of staged) forgetPreviewUrl(id);
        await Promise.allSettled(staged.map(deleteGuestBlob));
        importing.current = false;
      }
    },
    [boardId, createNote, importNotes, isGuest, notes],
  );

  const openFilePicker = useCallback(() => {
    fileRef.current?.click();
  }, []);

  const onPackFile = useCallback(
    async (list: FileList | null) => {
      const file = list?.[0];
      if (!file) return;
      await importPack(file);
      if (fileRef.current) fileRef.current.value = "";
    },
    [importPack],
  );

  const maybeImportDroppedFiles = useCallback(
    async (files: File[]) => {
      const pack = files.find(fileLooksLikeBoardPack);
      if (!pack) return false;
      await importPack(pack);
      return true;
    },
    [importPack],
  );

  return {
    fileRef,
    exportPack,
    importPack,
    openFilePicker,
    onPackFile,
    maybeImportDroppedFiles,
  };
}
