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
import { useNoteContext, type NoteData, type NoteUpdates } from "@/lib/note-context";
import { CanvasCard } from "../cards/CanvasCard";
import { useTheme } from "@/lib/theme";
import { playCue } from "@/themes/sound";
import { BulkActionToolbar } from "../notes/BulkActionToolbar";
import { CanvasControls } from "./CanvasControls";
import type { BoardChoice } from "./CanvasCommandPalette";
import { GroupFrame } from "./GroupFrame";
import { DropOverlay } from "../ingest/DropOverlay";
import { PasteCaptureDialog } from "../ingest/PasteCaptureDialog";
import {
  DEFAULT_NOTE_WIDTH,
  DEFAULT_NOTE_HEIGHT,
  DEFAULT_NOTE_TITLE,
  ZOOM_STEP,
} from "@/lib/constants";
import { noteFieldsEqual } from "@/lib/utils";
import { clampZoom, fitNotesToViewport, viewportCenterNotePosition } from "@/lib/canvas-viewport";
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
import { GUEST_BOARD_ID, useGuestStore, nudgeGuestNotes } from "@/lib/guest-store";
import { copyCardsToClipboard, payloadsForCards } from "@/lib/card-export";
import { cardRect, placeCards } from "@/lib/canvas-geometry";
import type { PasteAnchor } from "@/hooks/use-canvas-ingest";
import {
  boundsForNotes,
  DEFAULT_SPACE_HEIGHT,
  DEFAULT_SPACE_WIDTH,
  encloseRects,
  useGroupStore,
  type CanvasGroup,
} from "@/lib/group-store";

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
  onResize: (noteId: string, width: number, height: number) => void;
  onFetchLink: (noteId: string, url: string) => void;
  onPatch: (noteId: string, updates: NoteUpdates) => void;
  isGuest: boolean;
}

// A landing belongs to one placement, not to the lifetime of a mounted card.
// Animate the inner layer so the shell keeps its saved translate3d coordinates.
function landCard(shell: Element | null | undefined) {
  const layer = shell?.firstElementChild;
  if (!layer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  layer.classList.add("note-pop-in");
  const clear = () => layer.classList.remove("note-pop-in");
  // Bringing a lower card to the front reinserts its node. The browser cancels
  // the old animation and creates a replacement; let that one finish instead.
  const landing = () =>
    layer.getAnimations().find((animation) => animation instanceof CSSAnimation);
  const initial = landing();
  if (!initial) return clear();
  void initial.finished.then(clear, () => {
    const replacement = landing();
    if (replacement && replacement !== initial) void replacement.finished.then(clear, clear);
    else clear();
  });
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
  const [announcement, setAnnouncement] = useState(
    "Canvas ready. Press N to add a note, or paste anything.",
  );

  const handleLimitError = useCallback((err: Error) => {
    if (err.message?.includes("NoteLimitReached")) {
      setNoteLimitOpen(true);
      return;
    }
    handleMutationError(err, "We couldn't add that card. Try again.");
  }, []);

  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  useLayoutEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;
    el.style.transformOrigin = "0 0";
    let previous = getLiveViewport();
    let rest: ReturnType<typeof setTimeout>;
    const apply = (viewport: ReturnType<typeof getLiveViewport>) => {
      el.style.transform = worldTransform(viewport);
      el.toggleAttribute("data-low-zoom", viewport.zoom < 0.55);
      if (themeRef.current.Background && el.parentElement) {
        const style = el.parentElement.style;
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
    apply(getLiveViewport());
    const off = subscribeLiveViewport(apply);
    return () => {
      off();
      clearTimeout(rest);
    };
  }, []);

  const {
    isSpacePanningRef,
    screenToCanvas,
    handleCanvasMouseDown: handlePanMouseDown,
    handleCanvasMouseUp,
    handleMouseLeave,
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
    () => [
      // Guest writes are synchronous; React may not have rendered a preceding paste yet.
      ...(emptyState === "guest" || currentBoardId === GUEST_BOARD_ID
        ? useGuestStore.getState().notes.filter((note) => !note.trashed)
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

  const ingest = useCanvasIngest({
    boardId: currentBoardId,
    isGuest: emptyState === "guest" || currentBoardId === GUEST_BOARD_ID,
    canvasRef,
    screenToCanvas,
    anchorPoint,
    occupiedRects,
    maxZIndex,
    onCreated: (ids) =>
      setAnnouncement(ids.length === 1 ? "Added a card." : `Added ${ids.length} cards.`),
    createNote,
    updateNote: actions.updateNote,
    onLimit: () => setNoteLimitOpen(true),
    interceptFiles: (files) => pack.maybeImportDroppedFiles(files),
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      setCommandOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onCopy = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "c") return;
      if (event.shiftKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const selected = useUIStore.getState().selectedNoteIds;
      if (selected.size === 0) return;
      event.preventDefault();
      const cards = notesRef.current.filter((note) => selected.has(note._id));
      void payloadsForCards(cards)
        .then((payloads) => copyCardsToClipboard(payloads))
        .then((ok) => {
          if (ok)
            addToast({ title: cards.length > 1 ? "copied cards" : "copied", variant: "success" });
          else addToast({ title: "couldn't copy just now", variant: "warning" });
        });
    };
    window.addEventListener("keydown", onCopy);
    return () => window.removeEventListener("keydown", onCopy);
  }, []);

  const { startMarquee } = useMarqueeSelection(screenToCanvas, notes, canvasContainerRef);

  const dragCallbacks = useMemo<DragCallbacks>(
    () => ({
      onNoteDrop({ noteId, delta, selectedIds, hoverGroupId }) {
        playCue(themeRef.current, "land");
        const card = canvasContainerRef.current?.querySelector(
          `[data-note-id="${CSS.escape(noteId)}"]`,
        );
        landCard(card);
        const currentNotes = notesRef.current;
        const note = currentNotes.find((n) => n._id === noteId);
        if (!note) return;

        const dragSelection = new Set(selectedIds);
        const isMultiDrag = dragSelection.has(noteId) && dragSelection.size > 1;
        const ids = isMultiDrag ? Array.from(dragSelection) : [noteId];
        const noteMap = new Map(currentNotes.map((n) => [n._id, n]));
        const mutations: { id: string; x: number; y: number }[] = [];
        ids.forEach((id) => {
          const n = noteMap.get(id);
          if (n) mutations.push({ id, x: n.x + delta.x, y: n.y + delta.y });
        });
        void mutRef.current
          .bulkUpdatePositions(mutations)
          .catch((error) =>
            handleMutationError(
              error instanceof Error ? error : { message: "Couldn't move those cards." },
            ),
          );
        // A card you just moved should sit on top of the cards it now overlaps.
        if (
          !isMultiDrag &&
          currentNotes.some((other) => other._id !== noteId && other.zIndex >= note.zIndex)
        ) {
          void mutRef.current.bringToFront(noteId).catch(() => {});
        }
        useGroupStore.getState().setNoteMembership(ids, hoverGroupId);
        if (hoverGroupId) {
          const group = useGroupStore.getState().groups.find((item) => item.id === hoverGroupId);
          if (group) {
            const moved = new Map(mutations.map((item) => [item.id, item]));
            const rects = notesRef.current
              .filter((n) => group.noteIds.includes(n._id) || ids.includes(n._id))
              .map((n) => {
                const next = moved.get(n._id);
                return {
                  x: next ? next.x : n.x,
                  y: next ? next.y : n.y,
                  width: cardWidth(n),
                  height: cardHeight(n),
                };
              });
            useGroupStore.getState().updateGroup(hoverGroupId, encloseRects(group, rects));
          }
        }
      },

      onGroupDrop({ groupId, delta }) {
        const group = groupsRef.current.find((item) => item.id === groupId);
        if (!group) return;
        useGroupStore.getState().updateGroup(groupId, {
          x: group.x + delta.x,
          y: group.y + delta.y,
        });
        const noteMap = new Map(notesRef.current.map((n) => [n._id, n]));
        const mutations = group.noteIds.flatMap((id) => {
          const n = noteMap.get(id);
          return n ? [{ id, x: n.x + delta.x, y: n.y + delta.y }] : [];
        });
        if (mutations.length > 0) {
          void mutRef.current
            .bulkUpdatePositions(mutations)
            .catch((error) =>
              handleMutationError(
                error instanceof Error ? error : { message: "Couldn't move that space." },
              ),
            );
        }
      },

      onTrashedNoteDrop: () => {},
    }),
    [],
  );

  const drag = useDragEngine(canvasRef, [], dragCallbacks, isSpacePanningRef, notesRef, groupsRef);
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
      const target = e.target;
      if (!(target instanceof HTMLElement)) {
        handleCanvasPointerDown(e);
        return;
      }
      if (
        target.closest(
          'button, a, input, textarea, video, audio, iframe, [role="tab"], [contenteditable="true"]',
        )
      )
        return;
      const noteEl = target.closest("[data-note-id]");
      if (noteEl instanceof HTMLElement && noteEl.dataset.noteId) {
        if (e.button !== 0) return;
        const ui = useUIStore.getState();
        const id = noteEl.dataset.noteId;
        if (e.shiftKey || e.metaKey || e.ctrlKey) {
          // Shift/Cmd/Ctrl-click adds or removes a card from the selection.
          e.preventDefault();
          ui.toggleNoteSelection(id);
          return;
        }
        if (ui.selectedNoteIds.size > 0 && !ui.selectedNoteIds.has(id)) ui.clearSelection();
        drag.startTracking(
          noteEl.dataset.noteId,
          "note",
          e.clientX,
          e.clientY,
          noteEl,
          e.pointerId,
        );
        return;
      }
      const space = target.closest("[data-group-id]");
      if (space instanceof HTMLElement && space.dataset.groupId) {
        drag.startTracking(
          space.dataset.groupId,
          "group",
          e.clientX,
          e.clientY,
          space,
          e.pointerId,
        );
        return;
      }
      handleCanvasPointerDown(e);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [handleCanvasPointerDown],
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
        if (groupId) useGroupStore.getState().setNoteMembership([id], groupId);
        useUIStore.getState().setEditingNoteId(id);
        setAnnouncement("New note added. The editor is open.");
      } catch (error) {
        handleLimitError(error instanceof Error ? error : new Error(String(error)));
      } finally {
        setIsCreating(false);
      }
    },
    [currentBoardId, createNote, maxZIndex, handleLimitError, isCreating],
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

  const handleAddNoteButton = useCallback(() => {
    if (!currentBoardId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const position = viewportCenterNotePosition(
      rect.width,
      rect.height,
      getLiveViewport(),
      DEFAULT_NOTE_WIDTH,
      DEFAULT_NOTE_HEIGHT,
    );
    void createNoteAt(position.x, position.y);
  }, [currentBoardId, createNoteAt]);

  const createSpace = useCallback(
    (fromSelection = false) => {
      const selected = useUIStore.getState().selectedNoteIds;
      const selectedNotes = notesRef.current.filter((note) => selected.has(note._id));
      if (fromSelection && selectedNotes.length > 0) {
        const bounds = boundsForNotes(
          selectedNotes.map((note) => ({
            x: note.x,
            y: note.y,
            width: cardWidth(note),
            height: cardHeight(note),
          })),
        );
        if (!bounds) return;
        useGroupStore.getState().createGroup({
          title: "space",
          ...bounds,
          noteIds: selectedNotes.map((note) => note._id),
        });
        setAnnouncement(`Grouped ${selectedNotes.length} cards.`);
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
      setAnnouncement("New drop space added.");
    },
    [viewportCenter, occupiedRects],
  );

  const ungroupSelection = useCallback(() => {
    const selected = Array.from(useUIStore.getState().selectedNoteIds);
    if (selected.length === 0) return;
    useGroupStore.getState().setNoteMembership(selected, null);
    setAnnouncement("Cards taken out of their space.");
  }, []);

  const fitToScreen = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const extras = groups.map((group) => ({
      x: group.x,
      y: group.y,
      width: group.width,
      height: group.height,
    }));
    useCanvasStore.getState().setCanvas(
      fitNotesToViewport(
        [
          ...notes.map((note) => ({
            x: note.x,
            y: note.y,
            width: cardWidth(note),
            height: cardHeight(note),
          })),
          ...extras,
        ],
        rect.width,
        rect.height,
      ),
    );
    setAnnouncement(
      notes.length === 0 ? "Canvas view reset." : `Fitted ${notes.length} cards to the view.`,
    );
  }, [notes, groups]);

  const handleCanvasKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (
        target !== event.currentTarget &&
        (target.matches('button, input, textarea, [contenteditable="true"]') ||
          target.closest('[role="menu"]'))
      )
        return;

      const state = useCanvasStore.getState();
      const live = getLiveViewport();
      const panStep = (event.shiftKey ? 160 : 40) / live.zoom;

      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        handleAddNoteButton();
        return;
      }
      if (event.key.toLowerCase() === "g" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        if (event.shiftKey) ungroupSelection();
        else createSpace(true);
        return;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        state.setCanvas({ zoom: clampZoom(live.zoom + ZOOM_STEP) });
        return;
      }
      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        state.setCanvas({ zoom: clampZoom(live.zoom - ZOOM_STEP) });
        return;
      }
      if (event.key === "0") {
        event.preventDefault();
        fitToScreen();
        return;
      }
      if (event.key.startsWith("Arrow") && useUIStore.getState().selectedNoteIds.size > 0) return;
      if (event.key === "ArrowLeft") state.setCanvas({ panX: live.panX + panStep });
      else if (event.key === "ArrowRight") state.setCanvas({ panX: live.panX - panStep });
      else if (event.key === "ArrowUp") state.setCanvas({ panY: live.panY + panStep });
      else if (event.key === "ArrowDown") state.setCanvas({ panY: live.panY - panStep });
      else return;
      event.preventDefault();
    },
    [fitToScreen, handleAddNoteButton, createSpace, ungroupSelection],
  );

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
  const trashMany = useCallback((requested: string[]) => {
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
    const timer = setTimeout(() => {
      ids.forEach((id) => tearTimersRef.current.delete(id));
      if (!mountedRef.current) return;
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
                void Promise.all(ids.map((id) => mutRef.current.restoreNote(id))).catch((error) =>
                  handleMutationError(
                    error instanceof Error ? error : { message: "Couldn't restore those cards." },
                  ),
                );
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
  }, []);

  const handleNoteTrash = useCallback((noteId: string) => trashMany([noteId]), [trashMany]);

  // Board-wide shortcuts for the selection. Skipped while typing or inside dialogs and menus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTypingTarget(event.target)) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'))
        return;
      if (
        target &&
        target !== document.body &&
        !target.closest(".canvas-grid") &&
        !target.closest("[data-canvas-chrome]")
      )
        return;
      const ui = useUIStore.getState();
      const selected = ui.selectedNoteIds;
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "a") {
        event.preventDefault();
        ui.selectAllNotes(notesRef.current.map((note) => note._id));
        setAnnouncement(`Selected ${notesRef.current.length} cards.`);
        return;
      }
      if (selected.size === 0) return;
      if (event.key === "Escape") {
        event.preventDefault();
        ui.clearSelection();
        setAnnouncement("Selection cleared.");
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && !mod) {
        if (target?.closest("button, a")) return;
        event.preventDefault();
        trashMany(Array.from(selected));
        return;
      }
      if (event.key.startsWith("Arrow") && !mod && !event.altKey) {
        if (target?.closest('button, a, [role="tab"]')) return;
        event.preventDefault();
        const step = event.shiftKey ? 40 : 8;
        const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        if (notesRef.current.some((n) => n.boardId === GUEST_BOARD_ID)) {
          void nudgeGuestNotes(Array.from(selected), dx, dy).catch((error) =>
            handleMutationError(error),
          );
          return;
        }
        const moves = notesRef.current
          .filter((note) => selected.has(note._id))
          .map((note) => ({ id: note._id, x: note.x + dx, y: note.y + dy }));
        if (moves.length === 0) return;
        void mutRef.current
          .bulkUpdatePositions(moves)
          .catch((error) =>
            handleMutationError(
              error instanceof Error ? error : { message: "Couldn't move those cards." },
            ),
          );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [trashMany]);

  const handleNoteBringToFront = useCallback((noteId: string) => {
    void mutRef.current
      .bringToFront(noteId)
      .catch((error) =>
        handleMutationError(
          error instanceof Error ? error : { message: "Couldn't bring that card forward." },
        ),
      );
  }, []);

  const handleNoteUpdateColor = useCallback((noteId: string, color: NoteColor) => {
    void mutRef.current
      .updateNote(noteId, { color })
      .catch((error) =>
        handleMutationError(
          error instanceof Error ? error : { message: "Couldn't recolor that card." },
        ),
      );
  }, []);

  const handleNoteResize = useCallback((noteId: string, width: number, height: number) => {
    void mutRef.current
      .updateNote(noteId, { width, height })
      .catch((error) =>
        handleMutationError(
          error instanceof Error ? error : { message: "Couldn't resize that card." },
        ),
      );
  }, []);

  const handleNotePatch = useCallback((noteId: string, updates: NoteUpdates) => {
    void mutRef.current
      .updateNote(noteId, updates)
      .catch((error) =>
        handleMutationError(
          error instanceof Error ? error : { message: "Couldn't update that card." },
        ),
      );
  }, []);

  const handleGroupPointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>, group: CanvasGroup) => {
      const frame = event.currentTarget.closest("[data-group-id]");
      if (frame instanceof HTMLElement) {
        drag.startTracking(group.id, "group", event.clientX, event.clientY, frame, event.pointerId);
      }
    },
    [drag],
  );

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
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleMouseLeave}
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
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onKeyDown={handleCanvasKeyDown}
            >
              {theme.Background && <theme.Background />}
              <p id="canvas-instructions" className="sr-only">
                Drop or paste anything to add a card. Press N for a note, Command V to paste,
                Command K for the command palette. Command G groups selected cards. Download this
                nook to open it in another browser. Use arrow keys to move the view, plus and minus
                to zoom, and 0 to fit all cards. Space on a card or Shift-click selects it. With
                cards selected, arrow keys move them, Delete removes them with undo, Escape clears
                the selection, and Command A selects all.
              </p>
              <div ref={canvasContainerRef} className="canvas-container">
                {groups.map((group) => (
                  <GroupFrame
                    key={group.id}
                    group={group}
                    onRename={(id, title) => useGroupStore.getState().updateGroup(id, { title })}
                    onDelete={(id) => useGroupStore.getState().deleteGroup(id)}
                    onResize={(id, width, height) =>
                      useGroupStore.getState().updateGroup(id, { width, height })
                    }
                    onPointerDown={handleGroupPointerDown}
                  />
                ))}
                {notes.map((note) => (
                  <NoteContainer
                    key={note._id}
                    defer={notes.length > 50}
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
        onPaste={() => void ingest.pasteFromClipboard()}
        onCreateSpace={() => createSpace(false)}
        isCreating={isCreating}
        pasteBusy={ingest.busy}
      />
      <BulkActionToolbar
        notes={notes}
        onGroup={() => createSpace(true)}
        onUngroup={ungroupSelection}
        onDelete={(ids) => trashMany(ids)}
      />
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
