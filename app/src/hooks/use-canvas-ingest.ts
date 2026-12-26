import { useCallback, useEffect, useRef, useState } from "react";
import type { NoteActions, NoteData } from "@/lib/note-context";
import {
  aspectRatioFromBlob,
  draftFromPasteItem,
  hoverKindFromTransfer,
  isTypingTarget,
  itemFromFile,
  itemFromPlainAndHtml,
  itemsFromClipboardParts,
  itemsFromDataTransfer,
  itemsFromFileList,
  kindFromMime,
  nameFromUrl,
  blobCapForMime,
  sizeForKind,
  sizeRefusalMessage,
  type CardDraft,
  type CardKind,
} from "@/lib/ingest";
import { putGuestBlob } from "@/lib/guest-blobs";
import { forgetPreviewUrl, rememberPreviewUrl, uploadBlobToConvex } from "@/lib/ingest/preview";
import { useMediaRemote } from "@/lib/media-remote";
import { addToast } from "@/lib/toast-store";
import { handleMutationError } from "@/lib/mutation-error";
import { GUEST_BOARD_ID, createGuestCard, tryDropGuestNotes } from "@/lib/guest-store";
import { placeCards, type Point, type Rect } from "@/lib/canvas-geometry";

/** Where a paste should land: under the pointer when it rests on the canvas, else the view center. */
export type PasteAnchor = "pointer" | "center";

interface UseCanvasIngestArgs {
  boardId: string | null;
  isGuest: boolean;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  screenToCanvas: (x: number, y: number) => { x: number; y: number };
  /** World point for a paste anchor. */
  anchorPoint: (anchor: PasteAnchor) => Point;
  /** World rectangles of cards already on the board. */
  occupiedRects: (active?: NoteData[]) => Rect[];
  maxZIndex: number;
  /** Called with the ids of cards created by one paste or drop. */
  onCreated?: (ids: string[]) => void;
  createNote: NoteActions["createNote"];
  updateNote: NoteActions["updateNote"];
  onLimit: () => void;
  interceptFiles?: (files: File[]) => Promise<boolean>;
}

export function useCanvasIngest({
  boardId,
  isGuest,
  screenToCanvas,
  anchorPoint,
  occupiedRects,
  maxZIndex,
  onCreated,
  createNote,
  updateNote,
  onLimit,
  interceptFiles,
}: UseCanvasIngestArgs) {
  const remote = useMediaRemote();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [hoverKind, setHoverKind] = useState<CardKind | "file" | null>(null);
  const [pasteCapture, setPasteCapture] = useState(false);
  const [busy, setBusy] = useState(false);
  const zRef = useRef(maxZIndex);
  zRef.current = maxZIndex;
  // Concurrent pastes must not reuse a z-index before React re-renders.
  const zIssuedRef = useRef(0);
  const createdRef = useRef(onCreated);
  createdRef.current = onCreated;
  const occupiedRef = useRef(occupiedRects);
  occupiedRef.current = occupiedRects;
  const createRef = useRef(createNote);
  createRef.current = createNote;
  const updateRef = useRef(updateNote);
  updateRef.current = updateNote;
  const interceptRef = useRef(interceptFiles);
  interceptRef.current = interceptFiles;

  const persistDrafts = useCallback(
    async (drafts: CardDraft[], origin: Point) => {
      if (!boardId) return;
      setBusy(true);
      // Keep this batch's earlier positions until its writes reach the render snapshot.
      const placed: Rect[] = [];
      const created: string[] = [];
      try {
        if (boardId === GUEST_BOARD_ID) {
          const batch = await tryDropGuestNotes(
            drafts,
            origin,
            occupiedRef.current,
            Math.max(zRef.current, zIssuedRef.current),
          );
          if (batch) {
            created.push(...batch.ids);
            zIssuedRef.current = batch.zIndex;
            if (created.length < drafts.length) onLimit();
            return;
          }
        }
        for (let index = 0; index < drafts.length; index += 1) {
          const draft = drafts[index];
          const [point] = placeCards([draft], origin, [...occupiedRef.current(), ...placed]);
          const z = Math.max(zRef.current, zIssuedRef.current) + 1;
          zIssuedRef.current = z;
          try {
            const create =
              isGuest || boardId === GUEST_BOARD_ID
                ? (args: Parameters<NoteActions["createNote"]>[0]) =>
                    createGuestCard(args, draft.blob)
                : createRef.current;
            const id = await create({
              boardId,
              title: draft.title,
              description: draft.description,
              color: draft.color,
              x: point.x,
              y: point.y,
              width: draft.width,
              height: draft.height,
              zIndex: z,
              kind: draft.kind,
              mime: draft.mime,
              fileName: draft.fileName,
              fileSize: draft.fileSize,
              href: draft.href,
              htmlAlt: draft.htmlAlt,
              textPreview: draft.textPreview,
              aspectRatio: draft.aspectRatio,
            });
            created.push(id);
            placed.push({ ...point, width: draft.width, height: draft.height });
            if (draft.blob) {
              rememberPreviewUrl(id, draft.blob);
              if (isGuest || boardId === GUEST_BOARD_ID) {
                // Bytes committed before createGuestCard acknowledged the card.
              } else if (remote) {
                try {
                  const url = await remote.generateUploadUrl();
                  const storageId = await uploadBlobToConvex(url, draft.blob);
                  await remote.claim(storageId);
                  await updateRef.current(id, { storageId });
                  forgetPreviewUrl(id);
                } catch {
                  addToast({
                    title: "saved on this device",
                    description: "the file didn't reach the cloud just now.",
                    variant: "warning",
                  });
                  await putGuestBlob(id, draft.blob);
                }
              } else {
                await putGuestBlob(id, draft.blob);
              }
            }
            if (draft.kind === "link" && draft.href && remote && !isGuest) {
              void remote.unfurl(draft.href).then((result) => {
                if (result.ok === false) return;
                void updateRef.current(id, {
                  unfurlTitle: result.title,
                  unfurlDescription: result.description,
                  unfurlImage: result.image,
                  unfurlFavicon: result.favicon,
                  title: result.title || draft.title,
                });
              });
            }
          } catch (error) {
            if (error instanceof Error && error.message.includes("NoteLimitReached")) {
              onLimit();
              break;
            }
            handleMutationError(error instanceof Error ? error : new Error(String(error)));
          }
        }
      } finally {
        setBusy(false);
        if (created.length > 0) createdRef.current?.(created);
      }
    },
    [boardId, isGuest, onLimit, remote],
  );

  const ingestQueue = useRef(Promise.resolve());
  const enqueueDrafts = useCallback(
    (drafts: CardDraft[], origin: Point) => {
      const pending = ingestQueue.current.then(() => persistDrafts(drafts, origin));
      ingestQueue.current = pending.catch(() => {});
      return pending;
    },
    [persistDrafts],
  );

  const ingestItems = useCallback(
    async (
      items: Awaited<ReturnType<typeof itemsFromFileList>>,
      origin: { x: number; y: number },
    ) => {
      const drafts: CardDraft[] = [];
      for (const item of items) {
        const aspect = item.mime.startsWith("image/")
          ? await aspectRatioFromBlob(item.blob)
          : undefined;
        const result = draftFromPasteItem(item, aspect);
        if (result.ok === false) {
          addToast({ title: result.reason, variant: "warning", duration: 6000 });
          continue;
        }
        drafts.push(result.draft);
      }
      if (drafts.length === 0) return;
      await enqueueDrafts(drafts, origin);
    },
    [enqueueDrafts],
  );

  const anchorRef = useRef(anchorPoint);
  anchorRef.current = anchorPoint;

  const pasteAt = useCallback(
    async (items: Awaited<ReturnType<typeof itemsFromFileList>>, anchor: PasteAnchor) => {
      await ingestItems(items, anchorRef.current(anchor));
    },
    [ingestItems],
  );

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (isTypingTarget(event.target)) return;
      // A paste inside an open dialog (image preview, palette) is not meant for the board.
      if (
        event.target instanceof Element &&
        event.target.closest('[role="dialog"], [role="alertdialog"]')
      )
        return;
      if (!boardId) return;
      const data = event.clipboardData;
      if (!data) return;
      event.preventDefault();
      // Resolve the anchor now, while the pointer position matches the paste.
      const origin = anchorRef.current("pointer");
      void itemsFromDataTransfer(data, "paste").then((items) => ingestItems(items, origin));
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [boardId, ingestItems]);

  useEffect(() => {
    let depth = 0;
    const onDragOver = (event: DragEvent) => {
      if (!boardId) return;
      event.preventDefault();
      setDragging(true);
      setHoverKind(hoverKindFromTransfer(event.dataTransfer ?? null));
    };
    const onDragEnter = (event: DragEvent) => {
      if (!boardId) return;
      event.preventDefault();
      depth += 1;
      setDragging(true);
      setHoverKind(hoverKindFromTransfer(event.dataTransfer ?? null));
    };
    const onDragLeave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        setDragging(false);
        setHoverKind(null);
      }
    };
    const onDrop = (event: DragEvent) => {
      if (!boardId || !event.dataTransfer) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      setHoverKind(null);
      const files = Array.from(event.dataTransfer.files ?? []);
      const origin = screenToCanvas(event.clientX, event.clientY);
      // Snapshot the drop data synchronously; it is unreadable after this handler.
      const pending = itemsFromDataTransfer(event.dataTransfer, "drop");
      void (async () => {
        if (files.length > 0 && interceptRef.current && (await interceptRef.current(files))) return;
        await ingestItems(await pending, origin);
      })();
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [boardId, screenToCanvas, ingestItems]);

  const pasteFromClipboard = useCallback(async () => {
    try {
      if (!navigator.clipboard?.read) throw new Error("unsupported");
      const items = await navigator.clipboard.read();
      const parts = [];
      for (const item of items) {
        for (const type of item.types) {
          parts.push({ type, blob: await item.getType(type) });
        }
      }
      await pasteAt(await itemsFromClipboardParts(parts), "center");
    } catch {
      try {
        const text = await navigator.clipboard.readText();
        const item = itemFromPlainAndHtml(text, null);
        if (item) await pasteAt([item], "center");
      } catch {
        setPasteCapture(true);
        addToast({
          title: "Your browser blocked clipboard access — paste into the box.",
          variant: "warning",
        });
      }
    }
  }, [pasteAt]);

  const chooseFiles = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const onFilesPicked = useCallback(
    async (list: FileList | null) => {
      if (!list || list.length === 0) return;
      const files = Array.from(list);
      if (interceptRef.current && (await interceptRef.current(files))) {
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
      const items = await itemsFromFileList(files);
      await pasteAt(items, "center");
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [pasteAt],
  );

  const submitPasteCapture = useCallback(
    async (text: string) => {
      const item = itemFromPlainAndHtml(text, null);
      setPasteCapture(false);
      if (item) await pasteAt([item], "center");
    },
    [pasteAt],
  );

  const fetchLink = useCallback(
    async (noteId: string, url: string) => {
      if (remote && !isGuest) {
        const result = await remote.fetchRemoteFile(url);
        if (result.ok === false) {
          addToast({
            title: "kept the link instead",
            description: result.error,
            variant: "warning",
            duration: 7000,
          });
          return;
        }
        const kind = kindFromMime(result.mime);
        const size = sizeForKind(kind);
        await updateRef.current(noteId, {
          kind,
          storageId: result.storageId,
          mime: result.mime,
          fileName: result.fileName,
          fileSize: result.fileSize,
          description: result.fileName,
          textPreview: "",
          width: size.width,
          height: size.height,
        });
        return;
      }
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
        if (!response.ok) throw new Error("fetch failed");
        const blob = await response.blob();
        const mime = blob.type || "application/octet-stream";
        if (blob.size > blobCapForMime(mime)) {
          addToast({
            title: sizeRefusalMessage(mime, blob.size),
            variant: "warning",
            duration: 6000,
          });
          return;
        }
        const fileName = nameFromUrl(url) || "file";
        const item = await itemFromFile(new File([blob], fileName, { type: mime }));
        const drafted = draftFromPasteItem(item);
        if (drafted.ok === false) {
          addToast({ title: drafted.reason, variant: "warning", duration: 6000 });
          return;
        }
        rememberPreviewUrl(noteId, blob);
        await putGuestBlob(noteId, blob);
        await updateRef.current(noteId, {
          kind: drafted.draft.kind,
          mime: drafted.draft.mime,
          fileName: drafted.draft.fileName,
          fileSize: drafted.draft.fileSize,
          description: drafted.draft.description,
          textPreview: drafted.draft.textPreview,
          width: drafted.draft.width,
          height: drafted.draft.height,
        });
      } catch {
        addToast({
          title: "kept the link instead",
          description: "the file couldn't be fetched from here — often a CORS or hotlink block.",
          variant: "warning",
          duration: 7000,
        });
      }
    },
    [isGuest, remote],
  );

  return {
    dragging,
    hoverKind,
    pasteCapture,
    setPasteCapture,
    busy,
    fileInputRef,
    pasteFromClipboard,
    chooseFiles,
    onFilesPicked,
    submitPasteCapture,
    fetchLink,
  };
}
