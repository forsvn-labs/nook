import React, { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useUIStore } from '@/lib/store';
import { useCanvasStore } from '@/lib/canvas-store';
import { useNoteContext, type NoteData, type NoteUpdates } from '@/lib/note-context';
import { CanvasCard } from '../cards/CanvasCard';
import { BulkActionToolbar } from '../notes/BulkActionToolbar';
import { CanvasControls } from './CanvasControls';
import { CanvasCommandPalette } from './CanvasCommandPalette';
import { ActiveNoteOverlay } from './DragOverlayContent';
import { DropOverlay } from '../ingest/DropOverlay';
import { PasteCaptureDialog } from '../ingest/PasteCaptureDialog';
import {
  DEFAULT_NOTE_WIDTH,
  DEFAULT_NOTE_HEIGHT,
  DEFAULT_NOTE_TITLE,
  TEAR_DURATION_MS,
  ZOOM_STEP,
} from '@/lib/constants';
import { noteFieldsEqual } from '@/lib/utils';
import {
  clampZoom,
  fitNotesToViewport,
  viewportCenterNotePosition,
} from '@/lib/canvas-viewport';
import { handleMutationError } from '@/lib/mutation-error';
import { addToast } from '@/lib/toast-store';
import { IconClipboard, IconFile, IconPlus } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { useCanvasInteraction, isCanvasBackground } from '@/hooks/use-canvas-interaction';
import { useMarqueeSelection } from '@/hooks/use-marquee-selection';
import { useDragEngine } from '@/hooks/use-drag-engine';
import { useCanvasIngest } from '@/hooks/use-canvas-ingest';
import { isTypingTarget } from '@/lib/ingest';
import type { DragCallbacks } from '@/hooks/use-drag-engine';
import type { NoteColor } from '@/lib/constants';
import { NoteLimitNudge } from '../marketing/NoteLimitNudge';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { GUEST_BOARD_ID } from '@/lib/guest-store';
import type { BoardChoice } from './CanvasCommandPalette';
import { copyCardsToClipboard, payloadsForCards } from '@/lib/card-export';

const EMPTY_SET = new Set<string>();

function cardWidth(note: NoteData): number {
  return note.width > 0 ? note.width : DEFAULT_NOTE_WIDTH;
}

function cardHeight(note: NoteData): number {
  return note.height > 0 ? note.height : DEFAULT_NOTE_HEIGHT;
}

interface NoteContainerProps {
  note: NoteData;
  isHidden: boolean;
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

const NoteContainer = React.memo(function NoteContainer({
  note, isHidden, isDragging, isTearing, isTopNote,
  onTrash, onBringToFront, onUpdateColor, onResize, onFetchLink, onPatch, isGuest,
}: NoteContainerProps) {
  const isSelected = useUIStore(s => s.selectedNoteIds.has(note._id));
  const w = cardWidth(note);
  const h = cardHeight(note);
  return (
    <div
      data-note-id={note._id}
      className={isTearing ? 'note-tearing' : undefined}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: w,
        height: h,
        zIndex: isTearing ? 999999 : note.zIndex,
        contain: isTearing ? undefined : 'layout style',
        containIntrinsicSize: `${w}px ${h}px`,
        transform: `translate3d(${note.x}px, ${note.y}px, 0)`,
        touchAction: 'none',
      }}
    >
      <CanvasCard
        note={note}
        isHidden={isHidden}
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
    </div>
  );
}, (prev, next) => {
  if (prev.isHidden !== next.isHidden) return false;
  if (prev.isDragging !== next.isDragging) return false;
  if (prev.isTearing !== next.isTearing) return false;
  if (prev.isTopNote !== next.isTopNote) return false;
  if (prev.isGuest !== next.isGuest) return false;
  return noteFieldsEqual(prev.note, next.note);
});

interface BoardWorkspaceProps {
  emptyState?: 'guest' | 'board';
  boards?: BoardChoice[];
  onSwitchBoard?: (id: string) => void;
}

export default function BoardWorkspace({ emptyState = 'board', boards, onSwitchBoard }: BoardWorkspaceProps = {}) {
  const currentBoardId = useUIStore(state => state.currentBoardId);

  const { notes: allNotesRaw, actions } = useNoteContext();
  const mutRef = useRef(actions);
  mutRef.current = actions;

  const { createNote } = actions;

  const isLoading = allNotesRaw === undefined;
  const noteList = allNotesRaw ?? [];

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
        if (stabilized[i].zIndex < stabilized[i - 1].zIndex) { sortValid = false; break; }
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
  const [announcement, setAnnouncement] = useState('Canvas ready. Press N to add a note, or paste anything.');

  const handleLimitError = useCallback((err: Error) => {
    if (err.message?.includes("NoteLimitReached")) {
      setNoteLimitOpen(true);
      return;
    }
    handleMutationError(err, "We couldn't add that card. Try again.");
  }, []);

  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  const viewportBoundsRef = useRef({ minX: -Infinity, minY: -Infinity, maxX: Infinity, maxY: Infinity });
  const [cullTick, setCullTick] = useState(0);
  const cullTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLayoutEffect(() => {
    if (canvasContainerRef.current) {
      canvasContainerRef.current.style.transformOrigin = '0 0';
    }
    const CULL_MARGIN = 200;
    const MAX_CANVAS_MARGIN = 400;
    const CULL_INTERVAL = 200;
    const IDLE_DELAY = 120;

    const updateViewportBounds = (zoom: number, panX: number, panY: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const margin = Math.min(CULL_MARGIN / zoom, MAX_CANVAS_MARGIN);
      viewportBoundsRef.current = {
        minX: -panX - margin,
        minY: -panY - margin,
        maxX: -panX + w / zoom + margin,
        maxY: -panY + h / zoom + margin,
      };
    };

    const triggerCull = () => startTransition(() => setCullTick(t => t + 1));

    const initial = useCanvasStore.getState();
    let prevZoom = initial.zoom;
    let prevPanX = initial.panX;
    let prevPanY = initial.panY;
    updateViewportBounds(prevZoom, prevPanX, prevPanY);

    const sync = () => {
      const { zoom, panX, panY } = useCanvasStore.getState();
      if (zoom === prevZoom && panX === prevPanX && panY === prevPanY) return;
      prevZoom = zoom;
      prevPanX = panX;
      prevPanY = panY;
      if (canvasContainerRef.current) {
        canvasContainerRef.current.style.transform =
          `scale(${zoom}) translate(${panX}px, ${panY}px)`;
      }
      updateViewportBounds(zoom, panX, panY);
      if (!cullTimerRef.current) {
        cullTimerRef.current = setTimeout(() => {
          cullTimerRef.current = null;
          triggerCull();
        }, CULL_INTERVAL);
      }
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        idleTimerRef.current = null;
        triggerCull();
      }, IDLE_DELAY);
    };
    if (canvasContainerRef.current) {
      canvasContainerRef.current.style.transform =
        `scale(${prevZoom}) translate(${prevPanX}px, ${prevPanY}px)`;
    }
    const unsub = useCanvasStore.subscribe(sync);
    return () => {
      unsub();
      if (cullTimerRef.current) clearTimeout(cullTimerRef.current);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  const visibleNotes = useMemo(() => {
    const bounds = viewportBoundsRef.current;
    return notes.filter(n => {
      const noteRight = n.x + cardWidth(n);
      const noteBottom = n.y + cardHeight(n);
      return noteRight >= bounds.minX && n.x <= bounds.maxX &&
             noteBottom >= bounds.minY && n.y <= bounds.maxY;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, cullTick]);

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
    return viewportCenterNotePosition(w, h, useCanvasStore.getState(), width, height);
  }, []);

  const ingest = useCanvasIngest({
    boardId: currentBoardId,
    isGuest: emptyState === 'guest' || currentBoardId === GUEST_BOARD_ID,
    canvasRef,
    screenToCanvas,
    viewportCenter,
    maxZIndex,
    createNote,
    updateNote: actions.updateNote,
    onLimit: () => setNoteLimitOpen(true),
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      setCommandOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onCopy = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'c') return;
      if (event.shiftKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const selected = useUIStore.getState().selectedNoteIds;
      if (selected.size === 0) return;
      event.preventDefault();
      const cards = notesRef.current.filter((note) => selected.has(note._id));
      void payloadsForCards(cards).then((payloads) => copyCardsToClipboard(payloads)).then((ok) => {
        if (ok) addToast({ title: cards.length > 1 ? 'copied cards' : 'copied', variant: 'success' });
        else addToast({ title: "couldn't copy just now", variant: 'warning' });
      });
    };
    window.addEventListener('keydown', onCopy);
    return () => window.removeEventListener('keydown', onCopy);
  }, []);

  const {
    startMarquee,
  } = useMarqueeSelection(screenToCanvas, notes, canvasContainerRef);

  const notesRef = useRef(notes);
  notesRef.current = notes;

  const pendingDropPositions = useRef<Map<string, { x: number; y: number }> | null>(null);

  const dropTransitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useLayoutEffect(() => {
    const updates = pendingDropPositions.current;
    if (!updates) return;
    pendingDropPositions.current = null;
    const els: HTMLElement[] = [];
    updates.forEach((pos, id) => {
      const found = document.querySelector(`[data-note-id="${id}"]`);
      if (found instanceof HTMLElement) {
        found.style.transition = 'transform 0.15s ease-out';
        found.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
        els.push(found);
      }
    });
    if (els.length > 0) {
      if (dropTransitionTimer.current) clearTimeout(dropTransitionTimer.current);
      dropTransitionTimer.current = setTimeout(() => {
        dropTransitionTimer.current = null;
        els.forEach(el => el.style.transition = '');
      }, 160);
    }
  });

  const dragCallbacks = useMemo<DragCallbacks>(() => ({
    onNoteDrop({ noteId, delta, selectedIds }) {
      const currentNotes = notesRef.current;

      const note = currentNotes.find(n => n._id === noteId);
      if (!note) return;

      const dragSelection = new Set(selectedIds);
      const isMultiDrag = dragSelection.has(noteId) && dragSelection.size > 1;

      const posUpdates = new Map<string, { x: number; y: number }>();

      if (isMultiDrag) {
        const noteMap = new Map(currentNotes.map(n => [n._id, n]));
        const mutations: { id: string; x: number; y: number }[] = [];
        dragSelection.forEach(id => {
          const n = noteMap.get(id);
          if (n) {
            const pos = { x: n.x + delta.x, y: n.y + delta.y };
            posUpdates.set(id, pos);
            mutations.push({ id, ...pos });
          }
        });
        void mutRef.current.bulkUpdatePositions(mutations).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't move those cards." }));
      } else {
        const pos = { x: note.x + delta.x, y: note.y + delta.y };
        posUpdates.set(noteId, pos);
        void mutRef.current.updateNotePosition(noteId, pos.x, pos.y).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't move that card." }));
      }

      pendingDropPositions.current = posUpdates;
    },

    onTrashedNoteDrop: () => {
      // No visible trash can in v3; restoring handled by toast undo (wired in Phase 8).
    },
  }), []);

  const drag = useDragEngine(canvasRef, [], dragCallbacks, isSpacePanningRef);

  const draggingNote = drag.activeId ? notes.find(n => n._id === drag.activeId) : undefined;

  const dragHiddenNoteIds = useMemo(() => {
    if (!draggingNote || !drag.activeId) return EMPTY_SET;
    const set = new Set<string>();
    if (drag.dragSelectedIds.length > 1 && drag.dragSelectedIds.includes(drag.activeId)) {
      drag.dragSelectedIds.forEach(id => set.add(id));
    } else {
      set.add(drag.activeId);
    }
    return set;
  }, [drag.activeId, draggingNote, drag.dragSelectedIds]);

  const handleNotePointerDown = useCallback((e: React.PointerEvent) => {
    if (handleCanvasPointerDown(e)) return;
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const el = target.closest('[data-note-id]');
    if (el instanceof HTMLElement) drag.startTracking(el.dataset.noteId!, 'note', e.clientX, e.clientY, el);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleCanvasPointerDown]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    if (handlePanMouseDown(e)) return;

    if (e.button === 0 && !isSpacePanningRef.current) {
      if (!isCanvasBackground(e.target)) return;
      startMarquee(e);
    }
  }, [handlePanMouseDown, isSpacePanningRef, startMarquee]);

  const createNoteAt = useCallback(async (x: number, y: number) => {
    if (!currentBoardId || isCreating) return;
    setIsCreating(true);
    try {
      const id = await createNote({
        boardId: currentBoardId,
        title: DEFAULT_NOTE_TITLE,
        x,
        y,
        color: 'yellow',
        width: DEFAULT_NOTE_WIDTH,
        height: DEFAULT_NOTE_HEIGHT,
        zIndex: maxZIndex + 1,
      });
      useUIStore.getState().setEditingNoteId(id);
      setAnnouncement('New note added. The editor is open.');
    } catch (error) {
      handleLimitError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setIsCreating(false);
    }
  }, [currentBoardId, createNote, maxZIndex, handleLimitError, isCreating]);

  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    if (!currentBoardId) return;
    if (!isCanvasBackground(e.target)) return;
    const pos = screenToCanvas(e.clientX, e.clientY);
    void createNoteAt(pos.x, pos.y);
  }, [currentBoardId, screenToCanvas, createNoteAt]);

  const handleAddNoteButton = useCallback(() => {
    if (!currentBoardId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const position = viewportCenterNotePosition(
      rect.width,
      rect.height,
      useCanvasStore.getState(),
      DEFAULT_NOTE_WIDTH,
      DEFAULT_NOTE_HEIGHT,
    );
    void createNoteAt(position.x, position.y);
  }, [currentBoardId, createNoteAt]);

  const fitToScreen = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    useCanvasStore.getState().setCanvas(
      fitNotesToViewport(
        notes.map((note) => ({
          x: note.x,
          y: note.y,
          width: cardWidth(note),
          height: cardHeight(note),
        })),
        rect.width,
        rect.height,
      ),
    );
    setAnnouncement(notes.length === 0 ? 'Canvas view reset.' : `Fitted ${notes.length} cards to the view.`);
  }, [notes]);

  const handleCanvasKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (
      target !== event.currentTarget &&
      (target.matches('button, input, textarea, [contenteditable="true"]') || target.closest('[role="menu"]'))
    ) return;

    const state = useCanvasStore.getState();
    const panStep = (event.shiftKey ? 160 : 40) / state.zoom;

    if (event.key.toLowerCase() === 'n') {
      event.preventDefault();
      handleAddNoteButton();
      return;
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      state.setCanvas({ zoom: clampZoom(state.zoom + ZOOM_STEP) });
      return;
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      state.setCanvas({ zoom: clampZoom(state.zoom - ZOOM_STEP) });
      return;
    }
    if (event.key === '0') {
      event.preventDefault();
      fitToScreen();
      return;
    }
    if (event.key === 'ArrowLeft') state.setCanvas({ panX: state.panX + panStep });
    else if (event.key === 'ArrowRight') state.setCanvas({ panX: state.panX - panStep });
    else if (event.key === 'ArrowUp') state.setCanvas({ panY: state.panY + panStep });
    else if (event.key === 'ArrowDown') state.setCanvas({ panY: state.panY - panStep });
    else return;
    event.preventDefault();
  }, [fitToScreen, handleAddNoteButton]);

  const tearTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      tearTimersRef.current.forEach(t => clearTimeout(t));
    };
  }, []);

  const handleNoteTrash = useCallback((noteId: string) => {
    if (tearTimersRef.current.has(noteId)) return;
    setTearingNoteIds(prev => {
      const next = new Set(prev);
      next.add(noteId);
      return next;
    });
    const selection = useUIStore.getState().selectedNoteIds;
    if (selection.has(noteId)) {
      useUIStore.getState().toggleNoteSelection(noteId);
    }
    const deleteDelay = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : TEAR_DURATION_MS;
    const timer = setTimeout(() => {
      tearTimersRef.current.delete(noteId);
      if (!mountedRef.current) return;
      setTearingNoteIds(prev => {
        const next = new Set(prev);
        next.delete(noteId);
        return next;
      });
      setOptimisticTrashIds(prev => new Set(prev).add(noteId));
      void mutRef.current.trashNote(noteId).then(() => {
        if (!mountedRef.current) return;
        setOptimisticTrashIds(prev => {
          const next = new Set(prev);
          next.delete(noteId);
          return next;
        });
        addToast({
          title: 'card deleted',
          variant: 'default',
          action: {
            label: 'undo',
            onClick: () => {
              void mutRef.current.restoreNote(noteId).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't restore that card." }));
            },
          },
        });
      }).catch((err) => {
        if (!mountedRef.current) return;
        setOptimisticTrashIds(prev => {
          const next = new Set(prev);
          next.delete(noteId);
          return next;
        });
        handleMutationError(err instanceof Error ? err : { message: "Couldn't delete that card." });
      });
    }, deleteDelay);
    tearTimersRef.current.set(noteId, timer);
  }, []);

  const handleNoteBringToFront = useCallback((noteId: string) => {
    void mutRef.current.bringToFront(noteId).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't bring that card forward." }));
  }, []);

  const handleNoteUpdateColor = useCallback((noteId: string, color: NoteColor) => {
    void mutRef.current.updateNote(noteId, { color }).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't recolor that card." }));
  }, []);

  const handleNoteResize = useCallback((noteId: string, width: number, height: number) => {
    void mutRef.current.updateNote(noteId, { width, height }).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't resize that card." }));
  }, []);

  const handleNotePatch = useCallback((noteId: string, updates: NoteUpdates) => {
    void mutRef.current.updateNote(noteId, updates).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't update that card." }));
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
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleMouseLeave}
              onDoubleClick={handleDoubleClick}
              onPointerDown={handleNotePointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              onKeyDown={handleCanvasKeyDown}
            >
              <p id="canvas-instructions" className="sr-only">
                Drop or paste anything to add a card. Press N for a note, Command V to paste, Command K for the command palette.
                Use arrow keys to move the view, plus and minus to zoom, and 0 to fit all cards.
              </p>
              <div
                ref={canvasContainerRef}
                className="canvas-container"
              >
                {visibleNotes.map(note => (
                  <NoteContainer
                    key={note._id}
                    note={note}
                    isHidden={dragHiddenNoteIds.has(note._id)}
                    isDragging={drag.activeId === note._id}
                    isTearing={tearingNoteIds.has(note._id)}
                    isTopNote={note.zIndex === maxZIndex}
                    onTrash={handleNoteTrash}
                    onBringToFront={handleNoteBringToFront}
                    onUpdateColor={handleNoteUpdateColor}
                    onResize={handleNoteResize}
                    onFetchLink={ingest.fetchLink}
                    onPatch={handleNotePatch}
                    isGuest={emptyState === 'guest' || currentBoardId === GUEST_BOARD_ID}
                  />
                ))}
              </div>

              {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center" role="status">
                  <div className="rounded-[var(--radius)] border-2 border-border bg-card px-5 py-4 shadow-md">
                    <p className="font-[var(--font-display)] text-lg">opening your board…</p>
                    <p className="mt-1 text-sm text-muted-foreground">Your cards will settle here in a moment.</p>
                  </div>
                </div>
              )}

              {!isLoading && notes.length === 0 && (
                <CanvasEmptyState
                  onAddNote={handleAddNoteButton}
                  onPaste={() => void ingest.pasteFromClipboard()}
                  pasteBusy={ingest.busy}
                  isCreating={isCreating}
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
          </ContextMenuContent>
        </ContextMenu>
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>

      <div
        ref={drag.overlayRef}
        style={{
          position: 'fixed',
          left: 0,
          top: 0,
          zIndex: 9999,
          pointerEvents: 'none',
          willChange: 'transform',
          display: 'none',
        }}
      >
        {drag.activeType === 'note' && draggingNote && (
          <ActiveNoteOverlay
            note={draggingNote}
            activeId={drag.activeId}
            dragSelectedIds={drag.dragSelectedIds}
          />
        )}
      </div>

      <input
        ref={ingest.fileInputRef}
        type="file"
        multiple
        className="sr-only"
        aria-label="Choose files"
        onChange={(event) => void ingest.onFilesPicked(event.target.files)}
      />
      <PasteCaptureDialog
        open={ingest.pasteCapture}
        onOpenChange={ingest.setPasteCapture}
        onSubmit={(text) => void ingest.submitPasteCapture(text)}
      />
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
      />
      <CanvasControls
        onAddNote={handleAddNoteButton}
        onFitToScreen={fitToScreen}
        onPaste={() => void ingest.pasteFromClipboard()}
        isCreating={isCreating}
        pasteBusy={ingest.busy}
        showCaptureActions={notes.length > 0}
      />
      <BulkActionToolbar notes={notes} />
      <NoteLimitNudge
        open={noteLimitOpen}
        onClose={() => setNoteLimitOpen(false)}
      />
    </>
  );
}

function CanvasEmptyState({
  onAddNote,
  onPaste,
  pasteBusy,
  isCreating,
}: {
  onAddNote: () => void;
  onPaste: () => void;
  pasteBusy: boolean;
  isCreating: boolean;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
      <div className="flex max-w-lg flex-col items-center text-center">
        <p
          className="font-[var(--font-display)] font-medium text-foreground"
          style={{
            fontSize: 'clamp(2rem, 4vw + 0.75rem, 3.25rem)',
            lineHeight: 1.1,
            letterSpacing: '-0.015em',
            fontVariationSettings: "'SOFT' 100, 'opsz' 96",
          }}
        >
          Drop, paste, or click for a note.
        </p>
        <div className="pointer-events-auto mt-8 inline-flex overflow-hidden rounded-[var(--radius)] border-2 border-border bg-card shadow-[var(--shadow-sm)]">
          <Button
            type="button"
            size="lg"
            className="h-12 rounded-none border-0 shadow-none"
            onClick={onAddNote}
            disabled={isCreating}
            onDoubleClick={(event) => event.stopPropagation()}
            aria-label={isCreating ? 'Adding note' : 'Add note'}
          >
            <IconPlus aria-hidden />
            + note
          </Button>
          <button
            type="button"
            className="inline-flex h-12 items-center gap-2 border-l-2 border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            onClick={onPaste}
            disabled={pasteBusy}
            onDoubleClick={(event) => event.stopPropagation()}
            aria-label="Paste"
          >
            <IconClipboard className="h-4 w-4" aria-hidden />
            paste
          </button>
        </div>
      </div>
    </div>
  );
}
