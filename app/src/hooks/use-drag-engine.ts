/**
 * Imperative drag engine for canvas cards and drop spaces.
 *
 * Zero React re-renders during pointer-move. The original cards move via
 * translate3d on the note shells. React state only changes at drag boundaries.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { getLiveViewport, subscribeLiveViewport, useCanvasStore, type CanvasViewport } from '@/lib/canvas-store';
import { edgePanStep, worldDeltaBetween } from '@/lib/canvas-geometry';
import { useUIStore } from '@/lib/store';
import type { NoteData } from '@/lib/note-context';
import { DEFAULT_NOTE_WIDTH, DEFAULT_NOTE_HEIGHT, DRAG_ACTIVATION_DIST_SQ } from '@/lib/constants';
import { groupAtPoint, type CanvasGroup } from '@/lib/group-store';

export interface DragDelta {
  noteId: string | null;
  dx: number;
  dy: number;
  selectedIds: string[];
}

export interface DragState {
  activeId: string | null;
  activeType: 'note' | 'group' | 'trashed-note' | null;
  activeTrashedNote: NoteData | null;
  dragSelectedIds: string[];
  hoverGroupId: string | null;
}

export interface DragCallbacks {
  onNoteDrop: (p: {
    noteId: string;
    delta: { x: number; y: number };
    selectedIds: string[];
    droppedOnTrash: boolean;
    hoverGroupId: string | null;
  }) => void;
  onGroupDrop: (p: {
    groupId: string;
    delta: { x: number; y: number };
  }) => void;
  onTrashedNoteDrop: (p: {
    note: NoteData;
    droppedOnTrash: boolean;
    canvasDropPoint: { x: number; y: number } | null;
  }) => void;
}

const IDLE: DragState = {
  activeId: null,
  activeType: null,
  activeTrashedNote: null,
  dragSelectedIds: [],
  hoverGroupId: null,
};

function noteShell(id: string): HTMLElement | null {
  const found = document.querySelector(`[data-note-id="${id}"]`);
  return found instanceof HTMLElement ? found : null;
}

function groupShell(id: string): HTMLElement | null {
  const found = document.querySelector(`[data-group-id="${id}"]`);
  return found instanceof HTMLElement ? found : null;
}

function applyTranslate(el: HTMLElement, x: number, y: number) {
  el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
}

export function useDragEngine(
  canvasRef: React.RefObject<HTMLDivElement | null>,
  trashedNotes: NoteData[],
  callbacks: DragCallbacks,
  isSpacePanningRef: React.RefObject<boolean>,
  notesRef: React.RefObject<NoteData[]>,
  groupsRef: React.RefObject<CanvasGroup[]>,
) {
  const [state, setState] = useState<DragState>(IDLE);

  const ctx = useRef({
    state: IDLE,
    trashedNotes,
    callbacks,
  });
  ctx.current.state = state;
  ctx.current.trashedNotes = trashedNotes;
  ctx.current.callbacks = callbacks;

  const overlayRef = useRef<HTMLDivElement>(null);
  const dragDeltaRef = useRef<DragDelta>({
    noteId: null, dx: 0, dy: 0, selectedIds: [],
  });
  const dragStartListeners = useRef<Set<() => void>>(new Set());

  const tracking = useRef<{
    id: string | null;
    type: 'note' | 'group' | 'trashed-note' | null;
    pointerId: number | null;
    captureElement: HTMLElement | null;
    startX: number;
    startY: number;
    origins: Map<string, { x: number; y: number }>;
    groupOrigin: { x: number; y: number } | null;
    activated: boolean;
    isOverTrash: boolean;
    trashEl: HTMLElement | null;
    trashRect: DOMRect | null;
    hoverGroupId: string | null;
    startViewport: CanvasViewport;
    canvasLeft: number;
    canvasTop: number;
    lastClientX: number;
    lastClientY: number;
    autoPanFrame: number | null;
    unsubscribeViewport: (() => void) | null;
  }>({
    id: null,
    type: null,
    pointerId: null,
    captureElement: null,
    startX: 0,
    startY: 0,
    origins: new Map(),
    groupOrigin: null,
    activated: false,
    isOverTrash: false,
    trashEl: null,
    trashRect: null,
    hoverGroupId: null,
    startViewport: { panX: 0, panY: 0, zoom: 1 },
    canvasLeft: 0,
    canvasTop: 0,
    lastClientX: 0,
    lastClientY: 0,
    autoPanFrame: null,
    unsubscribeViewport: null,
  });

  const [handlers] = useState(() => {
    const off = () => {
      window.removeEventListener('pointermove', handlers.move);
      window.removeEventListener('pointerup', handlers.up);
      window.removeEventListener('pointercancel', handlers.cancel);
      window.removeEventListener('keydown', handlers.key);
    };

    const clearHover = () => {
      document.querySelectorAll('.canvas-space-hot').forEach((el) => el.classList.remove('canvas-space-hot'));
    };

    const endDrag = () => {
      off();
      if (tracking.current.autoPanFrame !== null) cancelAnimationFrame(tracking.current.autoPanFrame);
      tracking.current.unsubscribeViewport?.();
      if (tracking.current.activated) useCanvasStore.getState().commitCanvas();
      canvasRef.current?.classList.remove('dnd-dragging');
      tracking.current.origins.forEach((_, id) => {
        noteShell(id)?.classList.remove('is-live-dragging');
      });
      if (tracking.current.type === 'group' && tracking.current.id) {
        groupShell(tracking.current.id)?.classList.remove('is-live-dragging');
      }
      tracking.current.trashEl?.classList.remove('trash-over');
      clearHover();
      tracking.current = {
        id: null, type: null, pointerId: null, captureElement: null, startX: 0, startY: 0,
        origins: new Map(), groupOrigin: null, activated: false,
        isOverTrash: false, trashEl: null, trashRect: null, hoverGroupId: null,
        startViewport: { panX: 0, panY: 0, zoom: 1 }, canvasLeft: 0, canvasTop: 0,
        lastClientX: 0, lastClientY: 0, autoPanFrame: null, unsubscribeViewport: null,
      };
      dragDeltaRef.current = { noteId: null, dx: 0, dy: 0, selectedIds: [] };
      setState(IDLE);
    };

    const moveShells = (canvasDx: number, canvasDy: number) => {
      tracking.current.origins.forEach((origin, id) => {
        const el = noteShell(id);
        if (el) applyTranslate(el, origin.x + canvasDx, origin.y + canvasDy);
      });
      if (tracking.current.type === 'group' && tracking.current.id && tracking.current.groupOrigin) {
        const el = groupShell(tracking.current.id);
        if (el) applyTranslate(el, tracking.current.groupOrigin.x + canvasDx, tracking.current.groupOrigin.y + canvasDy);
      }
    };

    /** World delta from the drag start to a client point, using the live viewport. */
    const deltaTo = (clientX: number, clientY: number) => {
      const t = tracking.current;
      return worldDeltaBetween(
        { x: t.startX - t.canvasLeft, y: t.startY - t.canvasTop },
        t.startViewport,
        { x: clientX - t.canvasLeft, y: clientY - t.canvasTop },
        getLiveViewport(),
      );
    };

    const follow = () => {
      const t = tracking.current;
      if (!t.activated) return;
      const delta = deltaTo(t.lastClientX, t.lastClientY);
      moveShells(delta.x, delta.y);
      dragDeltaRef.current.dx = delta.x;
      dragDeltaRef.current.dy = delta.y;
    };

    // Pan the view while the pointer rests near a canvas edge, so a card can be
    // carried past the visible area. The loop stops when the pointer leaves the edge.
    const autoPan = () => {
      const t = tracking.current;
      t.autoPanFrame = null;
      const canvas = canvasRef.current;
      if (!t.activated || !canvas) return;
      const step = edgePanStep(t.lastClientX, t.lastClientY, canvas.getBoundingClientRect());
      if (step.dx === 0 && step.dy === 0) return;
      const v = getLiveViewport();
      useCanvasStore.getState().setCanvasLive({ panX: v.panX + step.dx / v.zoom, panY: v.panY + step.dy / v.zoom });
      t.autoPanFrame = requestAnimationFrame(autoPan);
    };

    return {
      off,
      move(e: PointerEvent) {
        const t = tracking.current;
        if (!t.id) return;
        if (t.pointerId !== null && e.pointerId !== t.pointerId) return;

        const dx = e.clientX - t.startX;
        const dy = e.clientY - t.startY;

        if (!t.activated) {
          if (dx * dx + dy * dy < DRAG_ACTIVATION_DIST_SQ) return;
          t.activated = true;
          // Capture only real drags. Capturing pointerdown retargets ordinary
          // clicks to the shell, bypassing card editors and media controls.
          try {
            if (t.pointerId !== null) t.captureElement?.setPointerCapture(t.pointerId);
          } catch {
            /* window listeners still finish the gesture if capture is unavailable */
          }
          t.unsubscribeViewport = subscribeLiveViewport(follow);
          canvasRef.current?.classList.add('dnd-dragging');
          t.origins.forEach((_, id) => noteShell(id)?.classList.add('is-live-dragging'));
          if (t.type === 'group' && t.id) groupShell(t.id)?.classList.add('is-live-dragging');

          const snap = t.type === 'note'
            ? Array.from(t.origins.keys())
            : [];
          dragDeltaRef.current = { noteId: t.type === 'note' ? t.id : null, dx: 0, dy: 0, selectedIds: snap };
          dragStartListeners.current.forEach(fn => fn());
          const s: DragState = {
            activeId: t.id,
            activeType: t.type,
            activeTrashedNote: t.type === 'trashed-note'
              ? ctx.current.trashedNotes.find(n => n._id === t.id) ?? null
              : null,
            dragSelectedIds: snap,
            hoverGroupId: null,
          };
          ctx.current.state = s;
          setState(s);
        }

        t.lastClientX = e.clientX;
        t.lastClientY = e.clientY;
        follow();
        if (t.autoPanFrame === null) t.autoPanFrame = requestAnimationFrame(autoPan);

        if (!t.trashEl) {
          t.trashEl = document.querySelector<HTMLElement>('[data-trash-drop-zone]');
          if (t.trashEl) t.trashRect = t.trashEl.getBoundingClientRect();
        }
        if (t.trashEl && t.trashRect) {
          const r = t.trashRect;
          const over =
            e.clientX >= r.left && e.clientX <= r.right &&
            e.clientY >= r.top && e.clientY <= r.bottom;
          if (over !== t.isOverTrash) {
            t.isOverTrash = over;
            t.trashEl.classList.toggle('trash-over', over);
          }
        }

        if (t.type === 'note') {
          const point = (() => {
            const rect = canvasRef.current?.getBoundingClientRect();
            if (!rect) return null;
            const v = getLiveViewport();
            return {
              x: (e.clientX - rect.left) / v.zoom - v.panX,
              y: (e.clientY - rect.top) / v.zoom - v.panY,
            };
          })();
          let hoverId: string | null = null;
          if (point) {
            hoverId = groupAtPoint(groupsRef.current ?? [], point.x, point.y)?.id ?? null;
          }
          if (hoverId !== t.hoverGroupId) {
            clearHover();
            t.hoverGroupId = hoverId;
            if (hoverId) groupShell(hoverId)?.classList.add('canvas-space-hot');
          }
        }
      },

      up(e: PointerEvent) {
        const t = tracking.current;
        if (t.pointerId !== null && e.pointerId !== t.pointerId) return;
        if (!t.activated) { endDrag(); return; }

        const s = ctx.current.state;
        const v = getLiveViewport();
        const { x: dx, y: dy } = deltaTo(e.clientX, e.clientY);
        const droppedOnTrash = t.isOverTrash;

        if (s.activeType === 'note' && s.activeId) {
          ctx.current.callbacks.onNoteDrop({
            noteId: s.activeId,
            delta: { x: dx, y: dy },
            selectedIds: s.dragSelectedIds,
            droppedOnTrash,
            hoverGroupId: t.hoverGroupId,
          });
        } else if (s.activeType === 'group' && s.activeId) {
          ctx.current.callbacks.onGroupDrop({
            groupId: s.activeId,
            delta: { x: dx, y: dy },
          });
        } else if (s.activeType === 'trashed-note' && s.activeTrashedNote) {
          let canvasDropPoint: { x: number; y: number } | null = null;
          if (!droppedOnTrash && canvasRef.current) {
            const rect = canvasRef.current.getBoundingClientRect();
            canvasDropPoint = {
              x: (e.clientX - rect.left) / v.zoom - v.panX - DEFAULT_NOTE_WIDTH / 2,
              y: (e.clientY - rect.top) / v.zoom - v.panY - DEFAULT_NOTE_HEIGHT / 2,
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

      cancel(e?: PointerEvent) {
        const t = tracking.current;
        if (e && t.pointerId !== null && e.pointerId !== t.pointerId) return;
        t.origins.forEach((origin, id) => {
          const el = noteShell(id);
          if (el) applyTranslate(el, origin.x, origin.y);
        });
        if (t.type === 'group' && t.id && t.groupOrigin) {
          const el = groupShell(t.id);
          if (el) applyTranslate(el, t.groupOrigin.x, t.groupOrigin.y);
        }
        endDrag();
      },

      key(e: KeyboardEvent) {
        if (e.key === 'Escape') handlers.cancel();
      },
    };
  });

  const startTracking = useCallback((
    id: string,
    type: 'note' | 'group' | 'trashed-note',
    clientX: number,
    clientY: number,
    element: HTMLElement,
    pointerId?: number,
  ) => {
    if (isSpacePanningRef.current) return;
    if (tracking.current.id) return;

    const origins = new Map<string, { x: number; y: number }>();
    let groupOrigin: { x: number; y: number } | null = null;
    const notes = notesRef.current ?? [];

    if (type === 'note') {
      const selected = useUIStore.getState().selectedNoteIds;
      const ids = selected.has(id) && selected.size > 1 ? Array.from(selected) : [id];
      for (const noteId of ids) {
        const note = notes.find((n) => n._id === noteId);
        if (note) origins.set(noteId, { x: note.x, y: note.y });
      }
      if (!origins.has(id)) {
        const note = notes.find((n) => n._id === id);
        if (note) origins.set(id, { x: note.x, y: note.y });
      }
    } else if (type === 'group') {
      const group = (groupsRef.current ?? []).find((g) => g.id === id);
      if (!group) return;
      groupOrigin = { x: group.x, y: group.y };
      for (const noteId of group.noteIds) {
        const note = notes.find((n) => n._id === noteId);
        if (note) origins.set(noteId, { x: note.x, y: note.y });
      }
    }

    const canvasRect = canvasRef.current?.getBoundingClientRect();
    tracking.current = {
      startViewport: { ...getLiveViewport() },
      canvasLeft: canvasRect?.left ?? 0,
      canvasTop: canvasRect?.top ?? 0,
      lastClientX: clientX,
      lastClientY: clientY,
      autoPanFrame: null,
      unsubscribeViewport: null,
      id,
      type,
      pointerId: pointerId ?? null,
      captureElement: element,
      startX: clientX,
      startY: clientY,
      origins,
      groupOrigin,
      activated: false,
      isOverTrash: false,
      trashEl: null,
      trashRect: null,
      hoverGroupId: null,
    };

    window.addEventListener('pointermove', handlers.move);
    window.addEventListener('pointerup', handlers.up);
    window.addEventListener('pointercancel', handlers.cancel);
    window.addEventListener('keydown', handlers.key);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => handlers.off();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDragStart = useCallback((fn: () => void) => {
    dragStartListeners.current.add(fn);
    return () => { dragStartListeners.current.delete(fn); };
  }, []);

  return { ...state, overlayRef, startTracking, dragDeltaRef, onDragStart };
}
