/**
 * Imperative drag engine — replaces @dnd-kit/core for canvas note dragging.
 *
 * Zero React re-renders during pointer-move. React state only changes at
 * drag boundaries (activation / drop / cancel). Trash-zone hover and
 * overlay positioning are fully DOM-imperative via classList and overlayRef.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useCanvasStore } from '@/lib/canvas-store';
import { useUIStore } from '@/lib/store';
import type { NoteData } from '@/lib/note-context';
import { DEFAULT_NOTE_WIDTH, DEFAULT_NOTE_HEIGHT, DRAG_ACTIVATION_DIST_SQ } from '@/lib/constants';

// ── Public types ──────────────────────────────────────────────────────────────

export interface DragDelta {
  noteId: string | null;
  dx: number;
  dy: number;
  selectedIds: string[];
}

export interface DragState {
  activeId: string | null;
  activeType: 'note' | 'trashed-note' | null;
  activeTrashedNote: NoteData | null;
  dragSelectedIds: string[];
}

export interface DragCallbacks {
  onNoteDrop: (p: {
    noteId: string;
    delta: { x: number; y: number };
    selectedIds: string[];
    droppedOnTrash: boolean;
  }) => void;
  onTrashedNoteDrop: (p: {
    note: NoteData;
    droppedOnTrash: boolean;
    canvasDropPoint: { x: number; y: number } | null;
  }) => void;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const IDLE: DragState = {
  activeId: null,
  activeType: null,
  activeTrashedNote: null,
  dragSelectedIds: [],
};

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useDragEngine(
  canvasRef: React.RefObject<HTMLDivElement | null>,
  trashedNotes: NoteData[],
  callbacks: DragCallbacks,
  isSpacePanningRef: React.RefObject<boolean>,
) {
  const [state, setState] = useState<DragState>(IDLE);

  // Latest-value refs (stable containers — safe in one-shot useState init)
  const ctx = useRef({
    state: IDLE,
    trashedNotes,
    callbacks,
  });
  ctx.current.state = state;
  ctx.current.trashedNotes = trashedNotes;
  ctx.current.callbacks = callbacks;

  const overlayRef = useRef<HTMLDivElement>(null);

  // Live drag delta in canvas space — readable by ConnectionsLayer for real-time arrow updates
  const dragDeltaRef = useRef<DragDelta>({
    noteId: null, dx: 0, dy: 0, selectedIds: [],
  });
  // Notify subscribers when drag activates (avoids polling in ConnectionsLayer)
  const dragStartListeners = useRef<Set<() => void>>(new Set());

  // Tracking refs — mutated imperatively, never trigger renders
  const tracking = useRef<{
    noteId: string | null;
    type: 'note' | 'trashed-note' | null;
    startX: number;
    startY: number;
    rect: DOMRect | null;
    activated: boolean;
    isOverTrash: boolean;
    trashEl: HTMLElement | null;
    trashRect: DOMRect | null;
  }>({
    noteId: null,
    type: null,
    startX: 0,
    startY: 0,
    rect: null,
    activated: false,
    isOverTrash: false,
    trashEl: null,
    trashRect: null,
  });

  // ── Stable event handlers (created once, captured via useState init) ──────

  const [handlers] = useState(() => {
    // Remove window listeners
    const off = () => {
      window.removeEventListener('pointermove', handlers.move);
      window.removeEventListener('pointerup', handlers.up);
      window.removeEventListener('keydown', handlers.key);
    };

    const endDrag = () => {
      off();
      canvasRef.current?.classList.remove('dnd-dragging');
      if (overlayRef.current) overlayRef.current.style.display = 'none';
      // Clean up imperative trash-over class
      tracking.current.trashEl?.classList.remove('trash-over');
      tracking.current = {
        noteId: null, type: null, startX: 0, startY: 0,
        rect: null, activated: false, isOverTrash: false, trashEl: null, trashRect: null,
      };
      dragDeltaRef.current = { noteId: null, dx: 0, dy: 0, selectedIds: [] };
      setState(IDLE);
    };

    return {
      off,
      move(e: PointerEvent) {
        const t = tracking.current;
        if (!t.noteId) return;

        const dx = e.clientX - t.startX;
        const dy = e.clientY - t.startY;

        // ── Activation check (once) ──
        if (!t.activated) {
          if (dx * dx + dy * dy < DRAG_ACTIVATION_DIST_SQ) return;
          t.activated = true;

          canvasRef.current?.classList.add('dnd-dragging');

          // Show overlay immediately — before React render for zero-delay visual feedback
          if (overlayRef.current) {
            overlayRef.current.style.display = '';
            overlayRef.current.style.transform =
              `translate3d(${t.rect!.left + dx}px, ${t.rect!.top + dy}px, 0)`;
          }

          if (t.type === 'note') {
            const snap = Array.from(useUIStore.getState().selectedNoteIds);
            dragDeltaRef.current = { noteId: t.noteId, dx: 0, dy: 0, selectedIds: snap };
            dragStartListeners.current.forEach(fn => fn());
            const s: DragState = {
              activeId: t.noteId,
              activeType: 'note',
              activeTrashedNote: null,
              dragSelectedIds: snap,
            };
            ctx.current.state = s;   // immediate (avoids race with pointerup)
            setState(s);
          } else {
            const note = ctx.current.trashedNotes.find(n => n._id === t.noteId);
            if (!note) { endDrag(); return; }
            const s: DragState = {
              activeId: t.noteId,
              activeType: 'trashed-note',
              activeTrashedNote: note,
              dragSelectedIds: [],
            };
            ctx.current.state = s;
            setState(s);
          }
        }

        // ── Move overlay (pure DOM — zero React renders) ──
        if (overlayRef.current && t.rect) {
          overlayRef.current.style.transform =
            `translate3d(${t.rect.left + dx}px, ${t.rect.top + dy}px, 0)`;
        }

        // ── Expose live delta in canvas space for ConnectionsLayer ──
        const cv = useCanvasStore.getState();
        dragDeltaRef.current.dx = dx / cv.zoom;
        dragDeltaRef.current.dy = dy / cv.zoom;

        // ── Trash collision (fully imperative — zero React renders) ──
        if (!t.trashEl) {
          t.trashEl = document.querySelector<HTMLElement>('[data-trash-drop-zone]');
          if (t.trashEl) t.trashRect = t.trashEl.getBoundingClientRect(); // cache once
        }
        if (t.trashEl && t.trashRect) {
          const r = t.trashRect;
          const over =
            e.clientX >= r.left && e.clientX <= r.right &&
            e.clientY >= r.top  && e.clientY <= r.bottom;
          if (over !== t.isOverTrash) {
            t.isOverTrash = over;
            // Toggle CSS class directly — no React re-render needed
            t.trashEl.classList.toggle('trash-over', over);
          }
        }
      },

      up(e: PointerEvent) {
        const t = tracking.current;

        if (!t.activated) { endDrag(); return; }

        const s = ctx.current.state;
        const cv = useCanvasStore.getState();
        const dx = (e.clientX - t.startX) / cv.zoom;
        const dy = (e.clientY - t.startY) / cv.zoom;
        const droppedOnTrash = t.isOverTrash;

        if (s.activeType === 'note' && s.activeId) {
          ctx.current.callbacks.onNoteDrop({
            noteId: s.activeId,
            delta: { x: dx, y: dy },
            selectedIds: s.dragSelectedIds,
            droppedOnTrash,
          });
        } else if (s.activeType === 'trashed-note' && s.activeTrashedNote) {
          let canvasDropPoint: { x: number; y: number } | null = null;
          if (!droppedOnTrash && canvasRef.current) {
            const rect = canvasRef.current.getBoundingClientRect();
            canvasDropPoint = {
              x: (e.clientX - rect.left) / cv.zoom - cv.panX - DEFAULT_NOTE_WIDTH / 2,
              y: (e.clientY - rect.top)  / cv.zoom - cv.panY - DEFAULT_NOTE_HEIGHT / 2,
            };
          }
          ctx.current.callbacks.onTrashedNoteDrop({
            note: s.activeTrashedNote,
            droppedOnTrash,
            canvasDropPoint,
          });
        }

        endDrag();
      },

      key(e: KeyboardEvent) {
        if (e.key === 'Escape') endDrag();
      },
    };
  });

  // ── startTracking (called from pointerdown on notes / trashed cards) ──────

  const startTracking = useCallback((
    noteId: string,
    type: 'note' | 'trashed-note',
    clientX: number,
    clientY: number,
    element: HTMLElement,
  ) => {
    if (isSpacePanningRef.current) return;
    if (tracking.current.noteId) return; // already tracking

    tracking.current = {
      noteId,
      type,
      startX: clientX,
      startY: clientY,
      rect: element.getBoundingClientRect(),
      activated: false,
      isOverTrash: false,
      trashEl: null,
      trashRect: null,
    };

    window.addEventListener('pointermove', handlers.move);
    window.addEventListener('pointerup',   handlers.up);
    window.addEventListener('keydown',     handlers.key);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => handlers.off();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDragStart = useCallback((fn: () => void) => {
    dragStartListeners.current.add(fn);
    return () => { dragStartListeners.current.delete(fn); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ...state, overlayRef, startTracking, dragDeltaRef, onDragStart };
}
