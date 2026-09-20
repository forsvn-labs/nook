import React, { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useUIStore } from '@/lib/store';
import { getLiveViewport, subscribeLiveViewport, useCanvasStore, worldTransform } from '@/lib/canvas-store';
import { useNoteContext, type NoteData, type NoteUpdates } from '@/lib/note-context';
import { CanvasCard } from '../cards/CanvasCard';
import { BulkActionToolbar } from '../notes/BulkActionToolbar';
import { CanvasControls } from './CanvasControls';
import type { BoardChoice } from './CanvasCommandPalette';
import { GroupFrame } from './GroupFrame';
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
import {
  IconClipboard,
  IconDownload,
  IconFile,
  IconFolderPlus,
  IconPlus,
  IconShare,
  IconUpload,
} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { useCanvasInteraction, isCanvasBackground, isMarqueeBackground } from '@/hooks/use-canvas-interaction';
import { useMarqueeSelection } from '@/hooks/use-marquee-selection';
import { useDragEngine } from '@/hooks/use-drag-engine';
import { useCanvasIngest } from '@/hooks/use-canvas-ingest';
import { useBoardPack } from '@/hooks/use-board-pack';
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
import { copyCardsToClipboard, payloadsForCards } from '@/lib/card-export';
import {
  boundsForNotes,
  DEFAULT_SPACE_HEIGHT,
  DEFAULT_SPACE_WIDTH,
  encloseRects,
  useGroupStore,
  type CanvasGroup,
} from '@/lib/group-store';

const CanvasCommandPalette = lazy(() =>
  import('./CanvasCommandPalette').then((m) => ({ default: m.CanvasCommandPalette })),
);

function cardWidth(note: NoteData): number {
  return note.width > 0 ? note.width : DEFAULT_NOTE_WIDTH;
}

function cardHeight(note: NoteData): number {
  return note.height > 0 ? note.height : DEFAULT_NOTE_HEIGHT;
}

interface NoteContainerProps {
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

const NoteContainer = React.memo(function NoteContainer({
  note, isDragging, isTearing, isTopNote,
  onTrash, onBringToFront, onUpdateColor, onResize, onFetchLink, onPatch, isGuest,
}: NoteContainerProps) {
  const isSelected = useUIStore(s => s.selectedNoteIds.has(note._id));
  const w = cardWidth(note);
  const h = cardHeight(note);
  return (
    <div
      data-note-id={note._id}
      className={isTearing ? 'note-tearing canvas-card-shell' : 'canvas-card-shell'}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: w,
        height: h,
        zIndex: isTearing ? 999999 : Math.max(1, note.zIndex),
        contain: isTearing ? undefined : 'layout style paint',
        transform: `translate3d(${note.x}px, ${note.y}px, 0)`,
        touchAction: 'none',
      }}
    >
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
    </div>
  );
}, (prev, next) => {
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
  boardName?: string;
}

export default function BoardWorkspace({
  emptyState = 'board',
  boards,
  onSwitchBoard,
  boardName = 'Nook',
}: BoardWorkspaceProps = {}) {
  const currentBoardId = useUIStore(state => state.currentBoardId);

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
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  useLayoutEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;
    el.style.transformOrigin = '0 0';
    const apply = (viewport: ReturnType<typeof getLiveViewport>) => {
      el.style.transform = worldTransform(viewport);
    };
    apply(getLiveViewport());
    return subscribeLiveViewport(apply);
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

  const pack = useBoardPack({
    boardId: currentBoardId,
    boardName,
    notes,
    isGuest: emptyState === 'guest' || currentBoardId === GUEST_BOARD_ID,
    createNote,
    importNotes: actions.importNotes,
  });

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
    interceptFiles: (files) => pack.maybeImportDroppedFiles(files),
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

  const dragCallbacks = useMemo<DragCallbacks>(() => ({
    onNoteDrop({ noteId, delta, selectedIds, hoverGroupId }) {
      const currentNotes = notesRef.current;
      const note = currentNotes.find(n => n._id === noteId);
      if (!note) return;

      const dragSelection = new Set(selectedIds);
      const isMultiDrag = dragSelection.has(noteId) && dragSelection.size > 1;
      const ids = isMultiDrag ? Array.from(dragSelection) : [noteId];
      const noteMap = new Map(currentNotes.map(n => [n._id, n]));
      const mutations: { id: string; x: number; y: number }[] = [];
      ids.forEach((id) => {
        const n = noteMap.get(id);
        if (n) mutations.push({ id, x: n.x + delta.x, y: n.y + delta.y });
      });
      void mutRef.current.bulkUpdatePositions(mutations).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't move those cards." }));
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
        void mutRef.current.bulkUpdatePositions(mutations).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't move that space." }));
      }
    },

    onTrashedNoteDrop: () => {},
  }), []);

  const drag = useDragEngine(canvasRef, [], dragCallbacks, isSpacePanningRef, notesRef, groupsRef);

  const handleNotePointerDown = useCallback((e: React.PointerEvent) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) {
      handleCanvasPointerDown(e);
      return;
    }
    if (target.closest('button, input, textarea, [contenteditable="true"]')) return;
    const noteEl = target.closest('[data-note-id]');
    if (noteEl instanceof HTMLElement && noteEl.dataset.noteId) {
      drag.startTracking(noteEl.dataset.noteId, 'note', e.clientX, e.clientY, noteEl, e.pointerId);
      return;
    }
    const space = target.closest('[data-group-id]');
    if (space instanceof HTMLElement && space.dataset.groupId) {
      drag.startTracking(space.dataset.groupId, 'group', e.clientX, e.clientY, space, e.pointerId);
      return;
    }
    handleCanvasPointerDown(e);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleCanvasPointerDown]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    if (handlePanMouseDown(e)) return;

    if (e.button === 0 && !isSpacePanningRef.current) {
      if (!isMarqueeBackground(e.target)) return;
      startMarquee(e);
    }
  }, [handlePanMouseDown, isSpacePanningRef, startMarquee]);

  const createNoteAt = useCallback(async (x: number, y: number, groupId?: string) => {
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
      if (groupId) useGroupStore.getState().setNoteMembership([id], groupId);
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
    const groupEl = e.target instanceof HTMLElement ? e.target.closest('[data-group-id]') : null;
    const groupId = groupEl instanceof HTMLElement ? groupEl.dataset.groupId : undefined;
    void createNoteAt(pos.x, pos.y, groupId);
  }, [currentBoardId, screenToCanvas, createNoteAt]);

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

  const createSpace = useCallback((fromSelection = false) => {
    const selected = useUIStore.getState().selectedNoteIds;
    const selectedNotes = notesRef.current.filter((note) => selected.has(note._id));
    if (fromSelection && selectedNotes.length > 0) {
      const bounds = boundsForNotes(selectedNotes.map((note) => ({
        x: note.x,
        y: note.y,
        width: cardWidth(note),
        height: cardHeight(note),
      })));
      if (!bounds) return;
      useGroupStore.getState().createGroup({
        title: 'space',
        ...bounds,
        noteIds: selectedNotes.map((note) => note._id),
      });
      setAnnouncement(`Grouped ${selectedNotes.length} cards.`);
      return;
    }
    const position = viewportCenter(DEFAULT_SPACE_WIDTH, DEFAULT_SPACE_HEIGHT);
    useGroupStore.getState().createGroup({
      title: 'space',
      x: position.x,
      y: position.y,
      width: DEFAULT_SPACE_WIDTH,
      height: DEFAULT_SPACE_HEIGHT,
      noteIds: [],
    });
    setAnnouncement('New drop space added.');
  }, [viewportCenter]);

  const ungroupSelection = useCallback(() => {
    const selected = Array.from(useUIStore.getState().selectedNoteIds);
    if (selected.length === 0) return;
    useGroupStore.getState().setNoteMembership(selected, null);
    setAnnouncement('Cards taken out of their space.');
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
    setAnnouncement(notes.length === 0 ? 'Canvas view reset.' : `Fitted ${notes.length} cards to the view.`);
  }, [notes, groups]);

  const handleCanvasKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (
      target !== event.currentTarget &&
      (target.matches('button, input, textarea, [contenteditable="true"]') || target.closest('[role="menu"]'))
    ) return;

    const state = useCanvasStore.getState();
    const live = getLiveViewport();
    const panStep = (event.shiftKey ? 160 : 40) / live.zoom;

    if (event.key.toLowerCase() === 'n') {
      event.preventDefault();
      handleAddNoteButton();
      return;
    }
    if (event.key.toLowerCase() === 'g' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      if (event.shiftKey) ungroupSelection();
      else createSpace(true);
      return;
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      state.setCanvas({ zoom: clampZoom(live.zoom + ZOOM_STEP) });
      return;
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      state.setCanvas({ zoom: clampZoom(live.zoom - ZOOM_STEP) });
      return;
    }
    if (event.key === '0') {
      event.preventDefault();
      fitToScreen();
      return;
    }
    if (event.key === 'ArrowLeft') state.setCanvas({ panX: live.panX + panStep });
    else if (event.key === 'ArrowRight') state.setCanvas({ panX: live.panX - panStep });
    else if (event.key === 'ArrowUp') state.setCanvas({ panY: live.panY + panStep });
    else if (event.key === 'ArrowDown') state.setCanvas({ panY: live.panY - panStep });
    else return;
    event.preventDefault();
  }, [fitToScreen, handleAddNoteButton, createSpace, ungroupSelection]);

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
      useGroupStore.getState().forgetNotes([noteId]);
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

  const handleGroupPointerDown = useCallback((event: React.PointerEvent<HTMLElement>, group: CanvasGroup) => {
    const frame = event.currentTarget.closest('[data-group-id]');
    if (frame instanceof HTMLElement) {
      drag.startTracking(group.id, 'group', event.clientX, event.clientY, frame, event.pointerId);
    }
  }, [drag]);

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
                Command G groups selected cards. Download this nook to open it in another browser.
                Use arrow keys to move the view, plus and minus to zoom, and 0 to fit all cards.
              </p>
              <div
                ref={canvasContainerRef}
                className="canvas-container"
              >
                {groups.map((group) => (
                  <GroupFrame
                    key={group.id}
                    group={group}
                    onRename={(id, title) => useGroupStore.getState().updateGroup(id, { title })}
                    onDelete={(id) => useGroupStore.getState().deleteGroup(id)}
                    onResize={(id, width, height) => useGroupStore.getState().updateGroup(id, { width, height })}
                    onPointerDown={handleGroupPointerDown}
                  />
                ))}
                {notes.map(note => (
                  <NoteContainer
                    key={note._id}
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

              {!isLoading && notes.length === 0 && groups.length === 0 && (
                <CanvasEmptyState
                  onAddNote={handleAddNoteButton}
                  onPaste={() => void ingest.pasteFromClipboard()}
                  onCreateSpace={() => createSpace(false)}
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

      <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>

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
        onAddNote={handleAddNoteButton}
        onFitToScreen={fitToScreen}
        onPaste={() => void ingest.pasteFromClipboard()}
        onCreateSpace={() => createSpace(false)}
        isCreating={isCreating}
        pasteBusy={ingest.busy}
        showCaptureActions={notes.length > 0 || groups.length > 0}
      />
      <BulkActionToolbar notes={notes} onGroup={() => createSpace(true)} onUngroup={ungroupSelection} />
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
  onCreateSpace,
  pasteBusy,
  isCreating,
}: {
  onAddNote: () => void;
  onPaste: () => void;
  onCreateSpace: () => void;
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
          <button
            type="button"
            className="inline-flex h-12 items-center gap-2 border-l-2 border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={onCreateSpace}
            onDoubleClick={(event) => event.stopPropagation()}
            aria-label="New drop space"
          >
            <IconFolderPlus className="h-4 w-4" aria-hidden />
            space
          </button>
        </div>
      </div>
    </div>
  );
}
