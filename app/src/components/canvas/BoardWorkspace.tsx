import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useUIStore } from "@/lib/store";
import {
  getLiveViewport,
  subscribeLiveViewport,
  useCanvasStore,
  worldTransform,
} from "@/lib/canvas-store";
import { noteKind, useNoteContext, type NoteData, type NoteUpdates } from "@/lib/note-context";
import { CanvasCard, openCard } from "../cards/CanvasCard";
import { useTheme } from "@/lib/theme";
import { playCue } from "@/themes/sound";
import { BulkActionToolbar } from "../notes/BulkActionToolbar";
import { CanvasControls } from "./CanvasControls";
import type { BoardChoice } from "./CanvasCommandPalette";
import { GroupFrame } from "./GroupFrame";
import { landCard } from "./land-card";
import { SelectionBox } from "./SelectionBox";
import { restoreResizePreview } from "./resize-gesture";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { DropOverlay } from "../ingest/DropOverlay";
import { PasteCaptureDialog } from "../ingest/PasteCaptureDialog";
import {
  DEFAULT_NOTE_WIDTH,
  DEFAULT_NOTE_HEIGHT,
  DEFAULT_NOTE_TITLE,
  ZOOM_FACTOR,
} from "@/lib/constants";
import { noteFieldsEqual } from "@/lib/utils";
import { copyArgs, guestNoteCopies } from "@/lib/card-copy";
import { suppressNextClick, watchPointer } from "@/lib/canvas-pointer";
import { fitNotesToViewport, gridScale, viewportCenterNotePosition } from "@/lib/canvas-viewport";
import { cameraTarget, moveCamera, zoomAround } from "@/lib/canvas-camera";
import { canvasCommand, type CanvasCommand } from "@/lib/canvas-hotkeys";
import { canvasHistory, type HistoryEntry } from "@/lib/canvas-history";
import { handleMutationError } from "@/lib/mutation-error";
import { addToast } from "@/lib/toast-store";
import {
  IconClipboard,
  IconDownload,
  IconFile,
  IconFolderPlus,
  IconPlus,
  IconShare,
  IconUpload,
} from "@tabler/icons-react";
import {
  useCanvasInteraction,
  isCanvasBackground,
  isMarqueeBackground,
} from "@/hooks/use-canvas-interaction";
import { useMarqueeSelection } from "@/hooks/use-marquee-selection";
import { useDragEngine } from "@/hooks/use-drag-engine";
import { useCanvasIngest } from "@/hooks/use-canvas-ingest";
import { useBoardPack } from "@/hooks/use-board-pack";
import { isTypingTarget } from "@/lib/ingest";
import type { DragCallbacks } from "@/hooks/use-drag-engine";
import type { NoteColor } from "@/lib/constants";
import { NoteLimitNudge } from "../marketing/NoteLimitNudge";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { createGuestCard, GUEST_BOARD_ID, nudgeGuestNotes, useGuestStore } from "@/lib/guest-store";
import { getGuestBlob } from "@/lib/guest-blobs";
import { rememberPreviewUrl } from "@/lib/ingest/preview";
import { copyCardsToClipboard } from "@/lib/card-export";
import { cardRect, placeCards, type Rect } from "@/lib/canvas-geometry";
import type { PasteAnchor } from "@/hooks/use-canvas-ingest";
import {
  boundsForNotes,
  DEFAULT_SPACE_HEIGHT,
  DEFAULT_SPACE_WIDTH,
  encloseRects,
  useGroupStore,
  type CanvasGroup,
} from "@/lib/group-store";

const LOW_ZOOM_CARDS = 50;
/** Offset of a duplicate from its original, in world units. */
const DUPLICATE_OFFSET = 24;

const asError = (error: Error, message: string) =>
  handleMutationError(error instanceof Error ? error : { message });

const CanvasCommandPalette = lazy(() =>
  import("./CanvasCommandPalette").then((m) => ({ default: m.CanvasCommandPalette })),
);

function cardWidth(note: NoteData): number {
  return note.width > 0 ? note.width : DEFAULT_NOTE_WIDTH;
}

function cardHeight(note: NoteData): number {
  return note.height > 0 ? note.height : DEFAULT_NOTE_HEIGHT;
}

interface NoteContainerProps {
  defer: boolean;
  note: NoteData;
  isDragging: boolean;
  isTearing: boolean;
  isTopNote: boolean;
  onTrash: (noteId: string) => void;
  onBringToFront: (noteId: string) => void;
  onUpdateColor: (noteId: string, color: NoteColor) => void;
  onResize: (noteId: string, rect: Rect) => void;
  onFetchLink: (noteId: string, url: string) => void;
  onPatch: (noteId: string, updates: NoteUpdates) => void;
  isGuest: boolean;
}

const NoteContainer = React.memo(
  function NoteContainer({
    note,
    isDragging,
    isTearing,
    isTopNote,
    defer,
    onTrash,
    onBringToFront,
    onUpdateColor,
    onResize,
    onFetchLink,
    onPatch,
    isGuest,
  }: NoteContainerProps) {
    const isSelected = useUIStore((s) => s.selectedNoteIds.has(note._id));
    const shell = useRef<HTMLDivElement>(null);
    const [near, setNear] = useState(false);
    useLayoutEffect(() => {
      if (Date.now() - note._creationTime < 500) landCard(shell.current);
    }, [note._creationTime]);
    useLayoutEffect(() => {
      const element = shell.current;
      if (!defer || !element) return;
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (
            !entry.isIntersecting &&
            (element.matches(":focus-within") ||
              element.querySelector("iframe") ||
              Array.from(element.querySelectorAll("audio,video")).some(
                (media) => media instanceof HTMLMediaElement && !media.paused,
              ))
          )
            return;
          setNear(entry.isIntersecting);
        },
        { rootMargin: "240px" },
      );
      observer.observe(element);
      return () => observer.disconnect();
    }, [defer]);
    const w = cardWidth(note);
    const h = cardHeight(note);
    return (
      <div
        ref={shell}
        data-note-id={note._id}
        className={`group canvas-card-shell${isTearing ? " note-tearing" : ""}${isSelected ? " is-selected" : ""}`}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: w,
          height: h,
          zIndex: isTearing ? 999999 : Math.max(1, note.zIndex),
          // No paint containment: it would clip the selection ring, hover lift, and resize grip.
          contain: isTearing ? undefined : "layout style",
          transform: `translate3d(${note.x}px, ${note.y}px, 0)`,
          touchAction: "none",
        }}
      >
        {!defer || near || isDragging || isSelected ? (
          <CanvasCard
            note={note}
            isDragging={isDragging}
            isTopNote={isTopNote}
            isSelected={isSelected}
            onTrash={onTrash}
            onBringToFront={onBringToFront}
            onUpdateColor={onUpdateColor}
            onResize={onResize}
            onFetchLink={onFetchLink}
            onPatch={onPatch}
            isGuest={isGuest}
          />
        ) : (
          <div className="distant-card" tabIndex={0} onFocus={() => setNear(true)}>
            {note.title}
          </div>
        )}
      </div>
    );
  },
  (prev, next) => {
    if (prev.defer !== next.defer) return false;
    if (prev.isDragging !== next.isDragging) return false;
    if (prev.isTearing !== next.isTearing) return false;
    if (prev.isTopNote !== next.isTopNote) return false;
    if (prev.isGuest !== next.isGuest) return false;
    return noteFieldsEqual(prev.note, next.note);
  },
);

interface BoardWorkspaceProps {
  emptyState?: "guest" | "board";
  boards?: BoardChoice[];
  onSwitchBoard?: (id: string) => void;
  boardName?: string;
}

export default function BoardWorkspace({
  emptyState = "board",
  boards,
  onSwitchBoard,
  boardName = "Nook",
}: BoardWorkspaceProps = {}) {
  const currentBoardId = useUIStore((state) => state.currentBoardId);
  const { board: theme } = useTheme();
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const { notes: allNotesRaw, actions } = useNoteContext();
  const mutRef = useRef(actions);
  mutRef.current = actions;

  const { createNote } = actions;

  const isLoading = allNotesRaw === undefined;
  const noteList = allNotesRaw ?? [];
  const groups = useGroupStore((state) => state.groups);

  const [optimisticTrashIds, setOptimisticTrashIds] = useState<Set<string>>(new Set());
  const [tearingNoteIds, setTearingNoteIds] = useState<Set<string>>(new Set());

  const prevMapRef = useRef<Map<string, NoteData>>(new Map());
  const prevSortedRef = useRef<NoteData[]>([]);
  const notes = useMemo(() => {
    const prevMap = prevMapRef.current;
    let anyChanged = false;

    const stabilized: NoteData[] = [];
    for (let i = 0; i < noteList.length; i++) {
      const n = noteList[i];
      if (n.trashed || optimisticTrashIds.has(n._id)) continue;
      const prev = prevMap.get(n._id);
      if (prev && noteFieldsEqual(prev, n)) {
        stabilized.push(prev);
      } else {
        anyChanged = true;
        stabilized.push(n);
      }
    }

    if (!anyChanged && stabilized.length === prevSortedRef.current.length) {
      let sortValid = true;
      for (let i = 1; i < stabilized.length; i++) {
        if (stabilized[i].zIndex < stabilized[i - 1].zIndex) {
          sortValid = false;
          break;
        }
      }
      if (sortValid) return prevSortedRef.current;
    }

    stabilized.sort((a, b) => a.zIndex - b.zIndex);

    const newMap = new Map<string, NoteData>();
    for (let i = 0; i < stabilized.length; i++) {
      newMap.set(stabilized[i]._id, stabilized[i]);
    }
    prevMapRef.current = newMap;
    prevSortedRef.current = stabilized;
    return stabilized;
  }, [noteList, optimisticTrashIds]);

  // Paint order comes from CSS z-index. DOM order stays put, so bringing a card
  // forward never restarts its animation, video, or preview.
  const domNotes = useMemo(() => {
    const current = new Map(notes.map((note) => [note._id, note]));
    return (allNotesRaw ?? [])
      .flatMap(({ _id }) => current.get(_id) ?? [])
      .sort((a, b) => a._creationTime - b._creationTime);
  }, [allNotesRaw, notes]);

  const maxZIndex = useMemo(() => {
    if (notes.length === 0) return 0;
    let max = notes[0].zIndex;
    for (let i = 1; i < notes.length; i++) {
      if (notes[i].zIndex > max) max = notes[i].zIndex;
    }
    return max;
  }, [notes]);

  const [noteLimitOpen, setNoteLimitOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [announcement, setAnnouncement] = useState(
    "Canvas ready. Press N to add a note, paste anything, or press ? for shortcuts.",
  );

  const handleLimitError = useCallback((err: Error) => {
    if (err.message?.includes("NoteLimitReached")) {
      setNoteLimitOpen(true);
      return;
    }
    handleMutationError(err, "We couldn't add that card. Try again.");
  }, []);

  useEffect(watchPointer, []);

  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  const backgroundRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;
    el.style.transformOrigin = "0 0";
    let previous = getLiveViewport();
    let rest: ReturnType<typeof setTimeout>;
    const apply = (viewport: ReturnType<typeof getLiveViewport>) => {
      el.style.transform = worldTransform(viewport);
      // Large boards drop shadows when zoomed out. Small boards keep their look.
      el.toggleAttribute(
        "data-low-zoom",
        viewport.zoom < 0.55 && notesRef.current.length > LOW_ZOOM_CARDS,
      );
      const grid = canvasRef.current?.style;
      if (grid) {
        grid.setProperty("--grid-x", `${viewport.panX * viewport.zoom}px`);
        grid.setProperty("--grid-y", `${viewport.panY * viewport.zoom}px`);
        grid.setProperty("--grid-scale", String(gridScale(viewport.zoom)));
      }
      // Only the background reads the trail. Setting it higher up would make the
      // browser restyle every card on each frame.
      const style = backgroundRef.current?.style;
      if (style) {
        const trail = (delta: number) => `${Math.max(-6, Math.min(6, delta))}px`;
        style.setProperty("--trail-x", trail(viewport.panX - previous.panX));
        style.setProperty("--trail-y", trail(viewport.panY - previous.panY));
        clearTimeout(rest);
        rest = setTimeout(() => {
          style.removeProperty("--trail-x");
          style.removeProperty("--trail-y");
        }, 150);
      }
      previous = viewport;
    };
    // Handles and toolbars keep their screen size. They update when the zoom
    // settles, because a new value restyles every card.
    const settle = () => {
      el.style.setProperty("--canvas-zoom", String(useCanvasStore.getState().zoom));
      apply(getLiveViewport());
    };
    settle();
    const offLive = subscribeLiveViewport(apply);
    const offSettled = useCanvasStore.subscribe(settle);
    return () => {
      offLive();
      offSettled();
      clearTimeout(rest);
    };
  }, []);
  const manyCards = notes.length > LOW_ZOOM_CARDS;
  useLayoutEffect(() => {
    canvasContainerRef.current?.toggleAttribute(
      "data-low-zoom",
      manyCards && getLiveViewport().zoom < 0.55,
    );
  }, [manyCards]);

  const {
    isSpacePanningRef,
    screenToCanvas,
    handleCanvasMouseDown: handlePanMouseDown,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
  } = useCanvasInteraction(canvasRef);

  const viewportCenter = useCallback((width: number, height: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const w = rect?.width ?? window.innerWidth;
    const h = rect?.height ?? window.innerHeight;
    return viewportCenterNotePosition(w, h, getLiveViewport(), width, height);
  }, []);

  // Last pointer position over the canvas, used to land keyboard pastes under the cursor.
  const pointerRef = useRef<{ clientX: number; clientY: number; inside: boolean }>({
    clientX: 0,
    clientY: 0,
    inside: false,
  });
  const anchorPoint = useCallback(
    (anchor: PasteAnchor) => {
      const pointer = pointerRef.current;
      if (anchor === "pointer" && pointer.inside)
        return screenToCanvas(pointer.clientX, pointer.clientY);
      return viewportCenter(0, 0);
    },
    [screenToCanvas, viewportCenter],
  );
  const occupiedRects = useCallback(
    (active?: NoteData[]) => [
      // Use the transaction snapshot when available. React may still show an earlier paste.
      ...(emptyState === "guest" || currentBoardId === GUEST_BOARD_ID
        ? (active ?? useGuestStore.getState().notes.filter((note) => !note.trashed))
        : notesRef.current
      ).map(cardRect),
      ...groupsRef.current
        .filter((group) => group.noteIds.length === 0)
        .map((group) => ({ x: group.x, y: group.y, width: group.width, height: group.height })),
    ],
    [emptyState, currentBoardId],
  );

  const pack = useBoardPack({
    boardId: currentBoardId,
    boardName,
    notes,
    isGuest: emptyState === "guest" || currentBoardId === GUEST_BOARD_ID,
    createNote,
    importNotes: actions.importNotes,
  });

  /** Save one undo step. `groupsBefore` lets it restore drop spaces too. */
  const record = useCallback(
    (
      label: string,
      steps: { undo?: () => Promise<void>; redo?: () => Promise<void> },
      groupsBefore = useGroupStore.getState().groups,
      mergeKey?: string,
    ): HistoryEntry => {
      const groupsAfter = useGroupStore.getState().groups;
      const setGroups = (next: CanvasGroup[]) => {
        if (groupsBefore !== groupsAfter) useGroupStore.getState().replaceGroups(next);
      };
      const entry: HistoryEntry = {
        label,
        undo: async () => {
          await steps.undo?.();
          setGroups(groupsBefore);
        },
        redo: async () => {
          await steps.redo?.();
          setGroups(groupsAfter);
        },
      };
      canvasHistory.push(entry, mergeKey ? { mergeKey } : undefined);
      return entry;
    },
    [],
  );
  const restoreMany = useCallback(async (ids: string[]) => {
    await mutRef.current.bulkRestore(ids);
  }, []);
  const recordCreated = useCallback(
    (label: string, ids: string[], groupsBefore?: CanvasGroup[]) =>
      record(
        label,
        { undo: () => mutRef.current.bulkTrash(ids), redo: () => restoreMany(ids) },
        groupsBefore,
      ),
    [record, restoreMany],
  );
  useEffect(() => {
    canvasHistory.clear();
    return () => canvasHistory.clear();
  }, [currentBoardId]);

  const ingest = useCanvasIngest({
    boardId: currentBoardId,
    isGuest: emptyState === "guest" || currentBoardId === GUEST_BOARD_ID,
    canvasRef,
    screenToCanvas,
    anchorPoint,
    occupiedRects,
    maxZIndex,
    onCreated: (ids) => {
      recordCreated("add", ids);
      setAnnouncement(ids.length === 1 ? "Added a card." : `Added ${ids.length} cards.`);
    },
    createNote,
    updateNote: actions.updateNote,
    onLimit: () => setNoteLimitOpen(true),
    interceptFiles: (files) => pack.maybeImportDroppedFiles(files),
  });

  const selectedNotes = useCallback(() => {
    const selected = useUIStore.getState().selectedNoteIds;
    return notesRef.current.filter((note) => selected.has(note._id));
  }, []);

  const copySelection = useCallback(async () => {
    const cards = selectedNotes();
    const ok = await copyCardsToClipboard(cards);
    if (ok) addToast({ title: cards.length > 1 ? "copied cards" : "copied", variant: "success" });
    else addToast({ title: "couldn't copy just now", variant: "warning" });
    return ok;
  }, [selectedNotes]);

  const { startMarquee } = useMarqueeSelection(screenToCanvas, notes, canvasContainerRef);

  const cloneCards = useCallback(
    async (cards: NoteData[], offset: number) => {
      const ids: string[] = [];
      let zIndex = Math.max(0, ...notesRef.current.map((note) => note.zIndex));
      try {
        const ordered = cards.slice().sort((a, b) => a.zIndex - b.zIndex);
        const copies = guestNoteCopies(ordered, offset, zIndex);
        if (copies && mutRef.current.importNotes) {
          try {
            await mutRef.current.importNotes(copies);
            return copies.map((copy) => copy._id);
          } catch (error) {
            // The batch is atomic. Save the prefix that fits using the original path.
            if (error.message !== "NoteLimitReached" && error.name !== "QuotaExceededError")
              throw error;
          }
        }
        for (const card of ordered) {
          zIndex += 1;
          const args = copyArgs(card, offset, zIndex);
          if (card.boardId === GUEST_BOARD_ID) {
            const blob = noteKind(card) === "note" ? null : await getGuestBlob(card._id);
            const id = await createGuestCard(args, blob ?? undefined);
            if (blob) rememberPreviewUrl(id, blob);
            ids.push(id);
          } else ids.push(await mutRef.current.createNote(args));
        }
      } catch (error) {
        handleLimitError(error instanceof Error ? error : new Error(String(error)));
      }
      return ids;
    },
    [handleLimitError],
  );

  const duplicateSelection = useCallback(async () => {
    const cards = selectedNotes();
    if (cards.length === 0) return;
    const ids = await cloneCards(cards, DUPLICATE_OFFSET);
    if (ids.length === 0) return;
    recordCreated("duplicate", ids);
    useUIStore.getState().setSelectedNoteIds(new Set(ids));
    setAnnouncement(ids.length === 1 ? "Card duplicated." : `${ids.length} cards duplicated.`);
  }, [cloneCards, recordCreated, selectedNotes]);

  const movePositions = useCallback(
    (cards: NoteData[], dx: number, dy: number) =>
      mutRef.current.bulkUpdatePositions(
        cards.map((note) => ({ id: note._id, x: note.x + dx, y: note.y + dy })),
      ),
    [],
  );

  const applyRects = useCallback(async (rects: Map<string, Rect>) => {
    await mutRef.current.bulkUpdateNotes(
      Array.from(rects, ([id, { x, y, width, height }]) => ({
        id,
        updates: { x, y, width, height },
      })),
    );
  }, []);
  const lastResize = useRef<Map<string, Rect> | null>(null);
  const handleResizeMany = useCallback(
    (rects: Map<string, Rect>) => {
      const before = new Map(
        notesRef.current
          .filter((note) => rects.has(note._id))
          .map((note) => [note._id, cardRect(note)]),
      );
      lastResize.current = rects;
      void applyRects(rects).catch((error) => asError(error, "Couldn't resize that card."));
      record("resize", {
        undo: async () => {
          await applyRects(before);
          // Resize and undo can land in the same journal replay. React then sees no
          // geometry change and leaves the pointer preview on the shells and frame.
          const canvas = canvasContainerRef.current;
          const guest = useGuestStore.getState();
          if (
            lastResize.current !== rects ||
            mutRef.current !== guest.actions ||
            !canvas ||
            canvas.closest(".canvas-resizing, .dnd-dragging")
          )
            return;
          lastResize.current = null;
          const saved = new Map(
            guest.notes.filter((n) => before.has(n._id)).map((n) => [n._id, cardRect(n)]),
          );
          restoreResizePreview(canvas, saved, useUIStore.getState().selectedNoteIds);
        },
        redo: () => applyRects(rects),
      });
    },
    [applyRects, record],
  );
  const handleNoteResize = useCallback(
    (noteId: string, rect: Rect) => handleResizeMany(new Map([[noteId, rect]])),
    [handleResizeMany],
  );

  const dragCallbacks: DragCallbacks = {
    onNoteHold(noteId) {
      useUIStore.getState().toggleNoteSelection(noteId);
      navigator.vibrate?.(10);
    },

    onNoteTap(noteId, touch) {
      if (touch) {
        // Once a hold has started a selection, taps add and remove cards.
        if (useUIStore.getState().selectedNoteIds.size === 0) return;
        suppressNextClick();
        useUIStore.getState().toggleNoteSelection(noteId);
        return;
      }
      // Releasing on one card of a group selection, without a drag, picks that card.
      const ui = useUIStore.getState();
      if (ui.selectedNoteIds.size > 1 && ui.selectedNoteIds.has(noteId))
        ui.setSelectedNoteIds(new Set([noteId]));
    },

    onNoteDrop({ noteId, ids, delta, hoverGroupId, duplicate }) {
      playCue(theme, "land");
      // A fade landing would blink a card that was visible all along.
      if (theme.motion.landing !== "fade")
        landCard(
          canvasContainerRef.current?.querySelector(`[data-note-id="${CSS.escape(noteId)}"]`),
        );
      const current = notesRef.current;
      const dragged = new Set(ids);
      const cards = current.filter((note) => dragged.has(note._id));
      const note = cards.find((item) => item._id === noteId);
      if (!note) return;
      const groupsBefore = useGroupStore.getState().groups;
      void movePositions(cards, delta.x, delta.y).catch((error) =>
        asError(error, "Couldn't move those cards."),
      );
      // A card you just moved should sit on top of the cards it now overlaps.
      if (
        ids.length === 1 &&
        current.some((other) => other._id !== noteId && other.zIndex >= note.zIndex)
      )
        void mutRef.current.bringToFront(noteId).catch(() => {});
      const store = useGroupStore.getState();
      const changesSpace = ids.some(
        (id) =>
          (groupsBefore.find((group) => group.noteIds.includes(id))?.id ?? null) !== hoverGroupId,
      );
      if (changesSpace) store.setNoteMembership(ids, hoverGroupId);
      const space = useGroupStore.getState().groups.find((group) => group.id === hoverGroupId);
      if (space) {
        const rects = current
          .filter((item) => space.noteIds.includes(item._id))
          .map((item) => {
            const rect = cardRect(item);
            return dragged.has(item._id)
              ? { ...rect, x: rect.x + delta.x, y: rect.y + delta.y }
              : rect;
          });
        const outer = encloseRects(space, rects);
        if (outer.width !== space.width || outer.height !== space.height)
          store.updateGroup(space.id, outer);
      }
      const undo = () => movePositions(cards, 0, 0);
      const redo = () => movePositions(cards, delta.x, delta.y);
      if (!duplicate) {
        record("move", { undo, redo }, groupsBefore);
        return;
      }
      // Alt-drag: the copies stay where the originals were.
      void cloneCards(cards, 0).then((copies) =>
        record(
          "duplicate",
          {
            undo: async () => {
              await mutRef.current.bulkTrash(copies);
              await undo();
            },
            redo: async () => {
              await restoreMany(copies);
              await redo();
            },
          },
          groupsBefore,
        ),
      );
    },

    onGroupDrop({ groupId, delta }) {
      const groupsBefore = useGroupStore.getState().groups;
      const group = groupsBefore.find((item) => item.id === groupId);
      if (!group) return;
      useGroupStore.getState().updateGroup(groupId, { x: group.x + delta.x, y: group.y + delta.y });
      const members = new Set(group.noteIds);
      const cards = notesRef.current.filter((note) => members.has(note._id));
      if (cards.length > 0)
        void movePositions(cards, delta.x, delta.y).catch((error) =>
          asError(error, "Couldn't move that space."),
        );
      record(
        "move space",
        {
          undo: () => movePositions(cards, 0, 0),
          redo: () => movePositions(cards, delta.x, delta.y),
        },
        groupsBefore,
      );
    },
  };

  const drag = useDragEngine(canvasRef, dragCallbacks, isSpacePanningRef, notesRef, groupsRef);
  const { startTracking, cancelDrag } = drag;
  useEffect(() => {
    if (drag.activeId) playCue(themeRef.current, "pickup");
  }, [drag.activeId]);

  const lastCount = useRef(notes.length);
  useEffect(() => {
    if (notes.length > lastCount.current && notes.some((n) => Date.now() - n._creationTime < 500)) {
      playCue(themeRef.current, "land");
    }
    lastCount.current = notes.length;
  }, [notes]);

  const handleNotePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (handleCanvasPointerDown(e)) {
        // A second finger landed: this is a pinch, not a card drag.
        cancelDrag();
        return;
      }
      const target = e.target;
      if (e.button !== 0 || isSpacePanningRef.current || !(target instanceof Element)) return;
      const control = target.closest(
        'button, a, input, textarea, video, audio, iframe, [role="tab"], [contenteditable="true"]',
      );
      // Previews and links that open a card can also start a drag. So can a
      // video, above its control bar.
      if (control && !control.hasAttribute("data-card-open")) {
        if (!(control instanceof HTMLVideoElement)) return;
        const bar = control.getBoundingClientRect().bottom - 60 * getLiveViewport().zoom;
        if (e.clientY > bar) return;
      }
      const shell = target.closest<HTMLElement>("[data-note-id]");
      const ui = useUIStore.getState();
      if (shell?.dataset.noteId) {
        const id = shell.dataset.noteId;
        if (e.shiftKey || e.metaKey || e.ctrlKey) {
          // Shift/Cmd/Ctrl-click adds or removes a card from the selection.
          e.preventDefault();
          ui.toggleNoteSelection(id);
          return;
        }
        // A tap opens a card, so a finger selects by holding. Preventing the
        // default also keeps the canvas menu from opening on that hold.
        if (e.pointerType === "touch") e.preventDefault();
        else if (!ui.selectedNoteIds.has(id)) ui.setSelectedNoteIds(new Set([id]));
        startTracking("note", id, shell, e);
        return;
      }
      const space = target.closest<HTMLElement>("[data-group-id]");
      if (space?.dataset.groupId) {
        if (!e.shiftKey) ui.clearSelection();
        // The empty part of a space pans the view under a finger.
        if (e.pointerType !== "touch") startTracking("group", space.dataset.groupId, space, e);
      }
    },
    [handleCanvasPointerDown, cancelDrag, isSpacePanningRef, startTracking],
  );

  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (handlePanMouseDown(e)) return;

      if (e.button === 0 && !isSpacePanningRef.current) {
        if (!isMarqueeBackground(e.target)) return;
        startMarquee(e);
      }
    },
    [handlePanMouseDown, isSpacePanningRef, startMarquee],
  );

  const createNoteAt = useCallback(
    async (x: number, y: number, groupId?: string) => {
      if (!currentBoardId || isCreating) return;
      setIsCreating(true);
      try {
        const id = await createNote({
          boardId: currentBoardId,
          title: DEFAULT_NOTE_TITLE,
          x,
          y,
          color: "yellow",
          width: DEFAULT_NOTE_WIDTH,
          height: DEFAULT_NOTE_HEIGHT,
          zIndex: maxZIndex + 1,
        });
        const groupsBefore = useGroupStore.getState().groups;
        if (groupId) useGroupStore.getState().setNoteMembership([id], groupId);
        recordCreated("add", [id], groupsBefore);
        const ui = useUIStore.getState();
        // Selected, so Backspace removes it right after the editor closes.
        ui.setSelectedNoteIds(new Set([id]));
        ui.setEditingNoteId(id);
        setAnnouncement("New note added. The editor is open.");
      } catch (error) {
        handleLimitError(error instanceof Error ? error : new Error(String(error)));
      } finally {
        setIsCreating(false);
      }
    },
    [currentBoardId, createNote, maxZIndex, handleLimitError, isCreating, recordCreated],
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (!currentBoardId) return;
      if (!isCanvasBackground(e.target)) return;
      const pos = screenToCanvas(e.clientX, e.clientY);
      const groupEl = e.target instanceof HTMLElement ? e.target.closest("[data-group-id]") : null;
      const groupId = groupEl instanceof HTMLElement ? groupEl.dataset.groupId : undefined;
      void createNoteAt(pos.x, pos.y, groupId);
    },
    [currentBoardId, screenToCanvas, createNoteAt],
  );

  const addNote = useCallback(
    (anchor: PasteAnchor) => {
      const size = { width: DEFAULT_NOTE_WIDTH, height: DEFAULT_NOTE_HEIGHT };
      const [position] = placeCards([size], anchorPoint(anchor), occupiedRects());
      void createNoteAt(position.x, position.y);
    },
    [anchorPoint, createNoteAt, occupiedRects],
  );
  const handleAddNoteButton = useCallback(() => addNote("center"), [addNote]);

  const createSpace = useCallback(
    (fromSelection = false) => {
      const cards = fromSelection ? selectedNotes() : [];
      const groupsBefore = useGroupStore.getState().groups;
      if (cards.length > 0) {
        const bounds = boundsForNotes(cards.map(cardRect));
        if (!bounds) return;
        const noteIds = cards.map((note) => note._id);
        useGroupStore.getState().setNoteMembership(noteIds, null);
        useGroupStore.getState().createGroup({ title: "space", ...bounds, noteIds });
        record("group", {}, groupsBefore);
        setAnnouncement(`Grouped ${cards.length} cards.`);
        return;
      }
      const center = viewportCenter(0, 0);
      const [position] = placeCards(
        [{ width: DEFAULT_SPACE_WIDTH, height: DEFAULT_SPACE_HEIGHT }],
        center,
        occupiedRects(),
      );
      useGroupStore.getState().createGroup({
        title: "space",
        x: position.x,
        y: position.y,
        width: DEFAULT_SPACE_WIDTH,
        height: DEFAULT_SPACE_HEIGHT,
        noteIds: [],
      });
      record("add space", {}, groupsBefore);
      setAnnouncement("New drop space added.");
    },
    [viewportCenter, occupiedRects, record, selectedNotes],
  );

  const changeGroups = useCallback(
    (label: string, change: (store: ReturnType<typeof useGroupStore.getState>) => void) => {
      const before = useGroupStore.getState().groups;
      change(useGroupStore.getState());
      record(label, {}, before);
    },
    [record],
  );

  const ungroupSelection = useCallback(() => {
    const selected = Array.from(useUIStore.getState().selectedNoteIds);
    if (selected.length === 0) return;
    changeGroups("ungroup", (store) => store.setNoteMembership(selected, null));
    setAnnouncement("Cards taken out of their space.");
  }, [changeGroups]);

  const fitRects = useCallback((rects: Rect[]) => {
    const box = canvasRef.current?.getBoundingClientRect();
    if (box) moveCamera(fitNotesToViewport(rects, box.width, box.height));
  }, []);

  const fitToScreen = useCallback(() => {
    const cards = notesRef.current.map(cardRect);
    fitRects([
      ...cards,
      ...groupsRef.current.map(({ x, y, width, height }) => ({ x, y, width, height })),
    ]);
    setAnnouncement(
      cards.length === 0 ? "Canvas view reset." : `Fitted ${cards.length} cards to the view.`,
    );
  }, [fitRects]);

  /** Zoom around the middle of the canvas. */
  const zoomTo = useCallback((zoom: number) => {
    const box = canvasRef.current?.getBoundingClientRect();
    if (box) moveCamera(zoomAround(zoom, box.width / 2, box.height / 2));
  }, []);
  const zoomIn = useCallback(() => zoomTo(cameraTarget().zoom * ZOOM_FACTOR), [zoomTo]);
  const zoomOut = useCallback(() => zoomTo(cameraTarget().zoom / ZOOM_FACTOR), [zoomTo]);
  const zoomActual = useCallback(() => zoomTo(1), [zoomTo]);

  const revealCard = useCallback((note: NoteData) => {
    const box = canvasRef.current?.getBoundingClientRect();
    if (!box) return;
    const rect = cardRect(note);
    const zoom = Math.max(1, cameraTarget().zoom);
    moveCamera({
      zoom,
      panX: (box.width / zoom - rect.width) / 2 - rect.x,
      panY: (box.height / zoom - rect.height) / 2 - rect.y,
    });
    useUIStore.getState().setSelectedNoteIds(new Set([note._id]));
  }, []);

  const tearTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      tearTimersRef.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  /** Delete cards with the tear animation, then offer one undo for all of them. */
  const trashMany = useCallback(
    (requested: string[]) => {
      const ids = requested.filter((id) => !tearTimersRef.current.has(id));
      if (ids.length === 0) return;
      playCue(themeRef.current, "delete");
      setTearingNoteIds((prev) => new Set([...prev, ...ids]));
      const selection = useUIStore.getState().selectedNoteIds;
      if (ids.some((id) => selection.has(id))) {
        useUIStore
          .getState()
          .setSelectedNoteIds(new Set([...selection].filter((id) => !ids.includes(id))));
      }
      const deleteDelay = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : themeRef.current.motion.deleteMs;
      // The undo step exists from the key press on. It waits for the delete, so a
      // quick Command Z cannot run ahead of the animation.
      let settled = () => {};
      const deleted = new Promise<void>((resolve) => {
        settled = resolve;
      });
      const groupsBefore = useGroupStore.getState().groups;
      const entry: HistoryEntry = {
        label: ids.length === 1 ? "delete" : `delete ${ids.length} cards`,
        undo: async () => {
          await deleted;
          await restoreMany(ids);
          useGroupStore.getState().replaceGroups(groupsBefore);
        },
        redo: async () => {
          await mutRef.current.bulkTrash(ids);
          useGroupStore.getState().forgetNotes(ids);
        },
      };
      canvasHistory.push(entry);
      const timer = setTimeout(() => {
        ids.forEach((id) => tearTimersRef.current.delete(id));
        if (!mountedRef.current) return settled();
        setTearingNoteIds((prev) => {
          const next = new Set(prev);
          ids.forEach((id) => next.delete(id));
          return next;
        });
        setOptimisticTrashIds((prev) => new Set([...prev, ...ids]));
        useGroupStore.getState().forgetNotes(ids);
        const clearOptimistic = () =>
          setOptimisticTrashIds((prev) => {
            const next = new Set(prev);
            ids.forEach((id) => next.delete(id));
            return next;
          });
        const trash =
          ids.length === 1 ? mutRef.current.trashNote(ids[0]) : mutRef.current.bulkTrash(ids);
        void trash
          .finally(settled)
          .then(() => {
            if (!mountedRef.current) return;
            clearOptimistic();
            setAnnouncement(
              ids.length === 1
                ? "Card deleted. Undo is available."
                : `${ids.length} cards deleted. Undo is available.`,
            );
            addToast({
              title: ids.length === 1 ? "card deleted" : `${ids.length} cards deleted`,
              variant: "default",
              action: {
                label: "undo",
                onClick: () => {
                  void canvasHistory
                    .undoEntry(entry)
                    .catch((error) => asError(error, "Couldn't restore those cards."));
                },
              },
            });
          })
          .catch((err) => {
            if (!mountedRef.current) return;
            clearOptimistic();
            handleMutationError(
              err instanceof Error ? err : { message: "Couldn't delete that card." },
            );
          });
      }, deleteDelay);
      ids.forEach((id) => tearTimersRef.current.set(id, timer));
    },
    [restoreMany],
  );

  const handleNoteTrash = useCallback((noteId: string) => trashMany([noteId]), [trashMany]);

  const nudge = useCallback(
    (key: string, far: boolean) => {
      const dx = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
      const dy = key === "ArrowUp" ? -1 : key === "ArrowDown" ? 1 : 0;
      const cards = selectedNotes();
      if (cards.length === 0) {
        const { panX, panY, zoom } = getLiveViewport();
        const step = (far ? 160 : 40) / zoom;
        useCanvasStore.getState().setCanvas({ panX: panX - dx * step, panY: panY - dy * step });
        return;
      }
      const step = far ? 40 : 8;
      const ids = cards.map((note) => note._id);
      const guest = cards[0].boardId === GUEST_BOARD_ID;
      const move = (sign: 1 | -1) => {
        // Guest storage adds the step to the saved position, so key repeat never
        // works from an old render.
        if (guest) return nudgeGuestNotes(ids, dx * step * sign, dy * step * sign);
        const now = notesRef.current.filter((note) => ids.includes(note._id));
        return movePositions(now, dx * step * sign, dy * step * sign);
      };
      void move(1).catch((error) => asError(error, "Couldn't move those cards."));
      record(
        "move",
        { undo: () => move(-1), redo: () => move(1) },
        undefined,
        `nudge:${ids.join()}`,
      );
    },
    [movePositions, record, selectedNotes],
  );

  const travel = useCallback((direction: "undo" | "redo") => {
    void canvasHistory[direction]().then(
      (label) =>
        setAnnouncement(
          label
            ? `${direction === "undo" ? "Undid" : "Redid"} ${label}.`
            : `Nothing to ${direction}.`,
        ),
      (error) => asError(error, `Couldn't ${direction} that change.`),
    );
  }, []);

  const runCommand = (command: CanvasCommand, event: KeyboardEvent): boolean => {
    // The palette loads on first use. Letters typed before it appears are a
    // search, not commands.
    if (commandOpen) {
      if (command === "escape") setCommandOpen(false);
      return true;
    }
    const ui = useUIStore.getState();
    const selected = selectedNotes();
    // Holding a key repeats movement, zoom, and undo. It must not add many cards.
    if (event.repeat && ["note", "space", "duplicate", "open", "help"].includes(command))
      return true;
    switch (command) {
      case "note":
        addNote("pointer");
        return true;
      case "space":
        createSpace(false);
        return true;
      case "help":
        setShortcutsOpen(true);
        return true;
      case "palette":
        setCommandOpen(true);
        return true;
      case "undo":
      case "redo":
        travel(command);
        return true;
      case "zoomIn":
        zoomIn();
        return true;
      case "zoomOut":
        zoomOut();
        return true;
      case "actualSize":
        zoomActual();
        return true;
      case "fit":
        fitToScreen();
        return true;
      case "arrow":
        nudge(event.key, event.shiftKey);
        return true;
      case "selectAll":
        ui.selectAllNotes(notesRef.current.map((note) => note._id));
        setAnnouncement(`Selected ${notesRef.current.length} cards.`);
        return true;
    }
    if (selected.length === 0) return false;
    switch (command) {
      case "escape":
        ui.clearSelection();
        setAnnouncement("Selection cleared.");
        return true;
      case "delete":
        trashMany(selected.map((note) => note._id));
        return true;
      case "open": {
        if (selected.length !== 1) return false;
        const [note] = selected;
        const shell = canvasContainerRef.current?.querySelector(
          `[data-note-id="${CSS.escape(note._id)}"]`,
        );
        if (noteKind(note) === "note") ui.setEditingNoteId(note._id);
        else if (shell) openCard(shell);
        return true;
      }
      case "copy":
        void copySelection();
        return true;
      case "cut":
        void copySelection().then((ok) => {
          if (ok) trashMany(selected.map((note) => note._id));
        });
        return true;
      case "duplicate":
        void duplicateSelection();
        return true;
      case "group":
        createSpace(true);
        return true;
      case "ungroup":
        ungroupSelection();
        return true;
      case "zoomSelection": {
        fitRects(selected.map(cardRect));
        return true;
      }
      default:
        return false;
    }
  };
  const runCommandRef = useRef(runCommand);
  runCommandRef.current = runCommand;

  // One listener for every board shortcut. It runs wherever focus is on the
  // board, except while typing or inside a dialog or menu.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const command = canvasCommand(event);
      if (!command || event.defaultPrevented || isTypingTarget(event.target)) return;
      const ui = useUIStore.getState();
      if (ui.editingNoteId) {
        // The editor owns the keyboard. Before it has loaded, Escape still closes.
        if (command === "escape" && !document.querySelector(".note-editor"))
          ui.setEditingNoteId(null);
        return;
      }
      const target = event.target instanceof Element ? event.target : document.body;
      if (
        target.closest(
          '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-sonner-toaster]',
        ) ||
        !(target === document.body || target.closest(".canvas-grid, [data-canvas-chrome]"))
      )
        return;
      if (command === "open" && target.closest('button, a, [role="tab"]')) return;
      if (command === "arrow" && target.closest('video, audio, [role="tab"]')) return;
      if (runCommandRef.current(command, event)) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleNoteBringToFront = useCallback((noteId: string) => {
    void mutRef.current
      .bringToFront(noteId)
      .catch((error) =>
        handleMutationError(
          error instanceof Error ? error : { message: "Couldn't bring that card forward." },
        ),
      );
  }, []);

  const recolor = useCallback(
    (ids: string[], color: NoteColor) => {
      const wanted = new Set(ids);
      const before = notesRef.current.filter((note) => wanted.has(note._id));
      const apply = () => mutRef.current.bulkUpdateColor(ids, color);
      void apply().catch((error) => asError(error, "Couldn't recolor that card."));
      record("color", {
        undo: () =>
          mutRef.current.bulkUpdateNotes(
            before.map((note) => ({ id: note._id, updates: { color: note.color } })),
          ),
        redo: apply,
      });
    },
    [record],
  );
  const handleNoteUpdateColor = useCallback(
    (noteId: string, color: NoteColor) => recolor([noteId], color),
    [recolor],
  );

  const handleNotePatch = useCallback((noteId: string, updates: NoteUpdates) => {
    void mutRef.current
      .updateNote(noteId, updates)
      .catch((error) =>
        handleMutationError(
          error instanceof Error ? error : { message: "Couldn't update that card." },
        ),
      );
  }, []);

  return (
    <>
      <div className="relative h-full overflow-hidden">
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div
              ref={canvasRef}
              className="relative h-full overflow-hidden canvas-grid cursor-default outline-none touch-none"
              role="region"
              aria-label="Cards canvas"
              aria-describedby="canvas-instructions"
              aria-busy={isLoading}
              tabIndex={0}
              onMouseDown={handleCanvasMouseDown}
              onDoubleClick={handleDoubleClick}
              onPointerDown={handleNotePointerDown}
              onPointerMove={(event) => {
                pointerRef.current = {
                  clientX: event.clientX,
                  clientY: event.clientY,
                  inside: true,
                };
                handleCanvasPointerMove(event);
              }}
              onPointerLeave={() => {
                pointerRef.current.inside = false;
              }}
              onContextMenu={(event) => {
                const { nativeEvent: native, target } = event;
                const touch = native instanceof PointerEvent && native.pointerType === "touch";
                if (touch && target instanceof Element && target.closest("[data-note-id]"))
                  event.preventDefault();
              }}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
            >
              {theme.Background && (
                <div ref={backgroundRef} className="contents">
                  <theme.Background />
                </div>
              )}
              <p id="canvas-instructions" className="sr-only">
                Drop or paste anything to add a card. Press N for a note. Enter opens a card, Space
                selects it, and Delete removes it. Arrow keys move the selected cards, or the view.
                Command Z undoes. Press the question mark key for all shortcuts.
              </p>
              <div ref={canvasContainerRef} className="canvas-container">
                {groups.map((group) => (
                  <GroupFrame
                    key={group.id}
                    group={group}
                    onRename={(id, title) =>
                      changeGroups("rename", (store) => store.updateGroup(id, { title }))
                    }
                    onDelete={(id) =>
                      changeGroups("remove space", (store) => store.deleteGroup(id))
                    }
                    onResize={(id, rect) =>
                      changeGroups("resize space", (store) => store.updateGroup(id, rect))
                    }
                  />
                ))}
                {domNotes.map((note) => (
                  <NoteContainer
                    key={note._id}
                    defer={manyCards}
                    note={note}
                    isDragging={drag.activeId === note._id}
                    isTearing={tearingNoteIds.has(note._id)}
                    isTopNote={note.zIndex === maxZIndex}
                    onTrash={handleNoteTrash}
                    onBringToFront={handleNoteBringToFront}
                    onUpdateColor={handleNoteUpdateColor}
                    onResize={handleNoteResize}
                    onFetchLink={ingest.fetchLink}
                    onPatch={handleNotePatch}
                    isGuest={emptyState === "guest" || currentBoardId === GUEST_BOARD_ID}
                  />
                ))}
                <SelectionBox notes={notes} onResize={handleResizeMany} />
              </div>

              {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center" role="status">
                  <div className="rounded-[var(--radius)] border-2 border-border bg-card px-5 py-4 shadow-md">
                    <p className="font-[family-name:var(--font-display)] text-lg">
                      opening your board…
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Your cards will settle here in a moment.
                    </p>
                  </div>
                </div>
              )}

              {!isLoading && notes.length === 0 && groups.length === 0 && (
                <CanvasEmptyState
                  onChooseFiles={ingest.chooseFiles}
                  onPaste={() => void ingest.pasteFromClipboard()}
                  pasteBusy={ingest.busy}
                />
              )}
              <DropOverlay active={ingest.dragging} hoverKind={ingest.hoverKind} />
            </div>
          </ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem onSelect={() => void ingest.pasteFromClipboard()}>
              <IconClipboard className="h-4 w-4" />
              paste
            </ContextMenuItem>
            <ContextMenuItem onSelect={ingest.chooseFiles}>
              <IconFile className="h-4 w-4" />
              choose files
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem onSelect={handleAddNoteButton}>
              <IconPlus className="h-4 w-4" />
              new note
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => createSpace(false)}>
              <IconFolderPlus className="h-4 w-4" />
              new drop space
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem onSelect={() => void pack.exportPack(false)}>
              <IconDownload className="h-4 w-4" />
              download this nook
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => void pack.exportPack(true)}>
              <IconShare className="h-4 w-4" />
              share this nook
            </ContextMenuItem>
            <ContextMenuItem onSelect={pack.openFilePicker}>
              <IconUpload className="h-4 w-4" />
              open a nook file
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <input
        ref={ingest.fileInputRef}
        type="file"
        multiple
        className="sr-only"
        aria-label="Choose files"
        onChange={(event) => void ingest.onFilesPicked(event.target.files)}
      />
      <input
        ref={pack.fileRef}
        type="file"
        accept=".nook.json,.nook,application/json"
        className="sr-only"
        aria-label="Open a Nook file"
        onChange={(event) => void pack.onPackFile(event.target.files)}
      />
      <PasteCaptureDialog
        open={ingest.pasteCapture}
        onOpenChange={ingest.setPasteCapture}
        onSubmit={(text) => void ingest.submitPasteCapture(text)}
      />
      {commandOpen ? (
        <Suspense fallback={null}>
          <CanvasCommandPalette
            open={commandOpen}
            onOpenChange={setCommandOpen}
            notes={notes}
            boards={boards}
            onAddNote={handleAddNoteButton}
            onPaste={() => void ingest.pasteFromClipboard()}
            onChooseFiles={ingest.chooseFiles}
            onFitToScreen={fitToScreen}
            onShowCard={revealCard}
            onShowShortcuts={() => setShortcutsOpen(true)}
            onSwitchBoard={onSwitchBoard}
            onCreateSpace={() => createSpace(false)}
            onGroupSelection={() => createSpace(true)}
            onDownload={() => void pack.exportPack(false)}
            onShare={() => void pack.exportPack(true)}
            onImport={pack.openFilePicker}
          />
        </Suspense>
      ) : null}
      <CanvasControls
        onSearch={() => setCommandOpen(true)}
        onChooseFiles={ingest.chooseFiles}
        onAddNote={handleAddNoteButton}
        onFitToScreen={fitToScreen}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onZoomActual={zoomActual}
        onPaste={() => void ingest.pasteFromClipboard()}
        onCreateSpace={() => createSpace(false)}
        isCreating={isCreating}
        pasteBusy={ingest.busy}
      />
      <BulkActionToolbar
        notes={notes}
        onGroup={() => createSpace(true)}
        onUngroup={ungroupSelection}
        onDelete={trashMany}
        onColor={recolor}
      />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <NoteLimitNudge open={noteLimitOpen} onClose={() => setNoteLimitOpen(false)} />
    </>
  );
}

function CanvasEmptyState({
  onChooseFiles,
  onPaste,
  pasteBusy,
}: {
  onChooseFiles: () => void;
  onPaste: () => void;
  pasteBusy: boolean;
}) {
  const { board: theme } = useTheme();
  const file = theme.empty.action === "file";
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
      <div className="canvas-empty flex max-w-xl flex-col items-center text-center">
        <span className="theme-mascot">
          <theme.Mark />
        </span>
        <h1>{theme.empty.title}</h1>
        <p>{theme.empty.detail}</p>
        <button
          className="theme-key theme-action pointer-events-auto"
          onClick={file ? onChooseFiles : onPaste}
          disabled={!file && pasteBusy}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          {file ? (
            <>
              <IconFile /> Choose a file
            </>
          ) : (
            <>
              <IconClipboard /> Paste from clipboard
            </>
          )}
        </button>
      </div>
    </div>
  );
}
