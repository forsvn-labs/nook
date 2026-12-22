/**
 * Imperative drag engine for canvas cards and drop spaces.
 *
 * Zero React re-renders during pointer-move. The original cards move via
 * translate3d on their shells. React state only changes at drag boundaries.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getLiveViewport,
  subscribeLiveViewport,
  useCanvasStore,
  type CanvasViewport,
} from "@/lib/canvas-store";
import { edgePanStep, worldDeltaBetween, type Point } from "@/lib/canvas-geometry";
import { suppressNextClick } from "@/lib/canvas-pointer";
import { useUIStore } from "@/lib/store";
import type { NoteData } from "@/lib/note-context";
import { DRAG_ACTIVATION_DIST_SQ, TOUCH_ACTIVATION_DIST_SQ } from "@/lib/constants";
import { groupAtPoint, type CanvasGroup } from "@/lib/group-store";

const HOLD_MS = 420;

type DragType = "note" | "group";

export interface DragCallbacks {
  onNoteDrop: (drop: {
    noteId: string;
    ids: string[];
    delta: Point;
    hoverGroupId: string | null;
    /** Alt was held on release: leave a copy behind. */
    duplicate: boolean;
  }) => void;
  onGroupDrop: (drop: { groupId: string; delta: Point }) => void;
  /** A press and release without movement. */
  onNoteTap: (noteId: string, touch: boolean) => void;
  /** A finger rested on a card without moving. */
  onNoteHold: (noteId: string) => void;
}

interface Moving {
  element: HTMLElement;
  origin: Point;
}

interface Tracking {
  id: string;
  type: DragType;
  pointerId: number;
  touch: boolean;
  holdTimer: ReturnType<typeof setTimeout> | null;
  shell: HTMLElement;
  /** Cards that move, in selection order. */
  ids: string[];
  /** Shells found once at activation, so a move never queries the DOM. */
  moving: Moving[];
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  canvas: { left: number; top: number; right: number; bottom: number };
  startViewport: CanvasViewport;
  activated: boolean;
  hoverGroupId: string | null;
  autoPanFrame: number | null;
  unsubscribe: (() => void) | null;
}

function shellFor(kind: "note" | "group", id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-${kind}-id="${CSS.escape(id)}"]`);
}

export function useDragEngine(
  canvasRef: React.RefObject<HTMLDivElement | null>,
  callbacks: DragCallbacks,
  isSpacePanningRef: React.RefObject<boolean>,
  notesRef: React.RefObject<NoteData[]>,
  groupsRef: React.RefObject<CanvasGroup[]>,
) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;
  const tracking = useRef<Tracking | null>(null);

  const [handlers] = useState(() => {
    const clearHover = () => {
      document
        .querySelectorAll(".canvas-space-hot")
        .forEach((element) => element.classList.remove("canvas-space-hot"));
    };

    const place = (delta: Point) => {
      for (const { element, origin } of tracking.current?.moving ?? []) {
        element.style.transform = `translate3d(${origin.x + delta.x}px, ${origin.y + delta.y}px, 0)`;
      }
    };

    /** World movement since the press, using the live viewport. */
    const currentDelta = (t: Tracking) =>
      worldDeltaBetween(
        { x: t.startX - t.canvas.left, y: t.startY - t.canvas.top },
        t.startViewport,
        { x: t.lastX - t.canvas.left, y: t.lastY - t.canvas.top },
        getLiveViewport(),
      );

    const follow = () => {
      const t = tracking.current;
      if (t?.activated) place(currentDelta(t));
    };

    // Pan the view while the pointer rests near a canvas edge, so a card can be
    // carried past the visible area. The loop stops when the pointer leaves the edge.
    const autoPan = () => {
      const t = tracking.current;
      if (!t) return;
      t.autoPanFrame = null;
      if (!t.activated) return;
      const step = edgePanStep(t.lastX, t.lastY, t.canvas);
      if (step.dx === 0 && step.dy === 0) return;
      const v = getLiveViewport();
      useCanvasStore
        .getState()
        .setCanvasLive({ panX: v.panX + step.dx / v.zoom, panY: v.panY + step.dy / v.zoom });
      t.autoPanFrame = requestAnimationFrame(autoPan);
    };

    const activate = (t: Tracking) => {
      t.activated = true;
      if (t.holdTimer) clearTimeout(t.holdTimer);
      // Capture only real drags. Capturing pointerdown retargets ordinary
      // clicks to the shell, bypassing card editors and media controls.
      try {
        t.shell.setPointerCapture(t.pointerId);
      } catch {
        /* window listeners still finish the gesture if capture is unavailable */
      }
      const notes = new Map((notesRef.current ?? []).map((note) => [note._id, note]));
      for (const id of t.ids) {
        const note = notes.get(id);
        const element = shellFor("note", id);
        if (note && element) t.moving.push({ element, origin: { x: note.x, y: note.y } });
      }
      if (t.type === "group") {
        const group = groupsRef.current?.find((item) => item.id === t.id);
        if (group) t.moving.push({ element: t.shell, origin: { x: group.x, y: group.y } });
      }
      t.moving.forEach(({ element }) => element.classList.add("is-live-dragging"));
      canvasRef.current?.classList.add("dnd-dragging");
      t.unsubscribe = subscribeLiveViewport(follow);
      setActiveId(t.id);
    };

    const updateHover = (t: Tracking) => {
      const v = getLiveViewport();
      const hoverId =
        groupAtPoint(
          groupsRef.current ?? [],
          (t.lastX - t.canvas.left) / v.zoom - v.panX,
          (t.lastY - t.canvas.top) / v.zoom - v.panY,
        )?.id ?? null;
      if (hoverId === t.hoverGroupId) return;
      clearHover();
      t.hoverGroupId = hoverId;
      if (hoverId) shellFor("group", hoverId)?.classList.add("canvas-space-hot");
    };

    const end = () => {
      const t = tracking.current;
      window.removeEventListener("pointermove", handlers.move);
      window.removeEventListener("pointerup", handlers.up);
      window.removeEventListener("pointercancel", handlers.cancel);
      window.removeEventListener("keydown", handlers.key, true);
      tracking.current = null;
      if (t?.holdTimer) clearTimeout(t.holdTimer);
      if (!t?.activated) return;
      if (t.autoPanFrame !== null) cancelAnimationFrame(t.autoPanFrame);
      t.unsubscribe?.();
      t.moving.forEach(({ element }) => element.classList.remove("is-live-dragging"));
      canvasRef.current?.classList.remove("dnd-dragging");
      clearHover();
      useCanvasStore.getState().commitCanvas();
      setActiveId(null);
    };

    return {
      move(event: PointerEvent) {
        const t = tracking.current;
        if (!t || event.pointerId !== t.pointerId) return;
        t.lastX = event.clientX;
        t.lastY = event.clientY;
        if (!t.activated) {
          if (
            (t.lastX - t.startX) ** 2 + (t.lastY - t.startY) ** 2 <
            (t.touch ? TOUCH_ACTIVATION_DIST_SQ : DRAG_ACTIVATION_DIST_SQ)
          )
            return;
          activate(t);
        }
        follow();
        if (t.autoPanFrame === null) t.autoPanFrame = requestAnimationFrame(autoPan);
        if (t.type === "note") updateHover(t);
      },

      up(event: PointerEvent) {
        const t = tracking.current;
        if (!t || event.pointerId !== t.pointerId) return;
        if (!t.activated) {
          end();
          if (t.type === "note") callbacksRef.current.onNoteTap(t.id, t.touch);
          return;
        }
        t.lastX = event.clientX;
        t.lastY = event.clientY;
        const delta = currentDelta(t);
        suppressNextClick();
        if (t.type === "note")
          callbacksRef.current.onNoteDrop({
            noteId: t.id,
            ids: t.ids,
            delta,
            hoverGroupId: t.hoverGroupId,
            duplicate: event.altKey,
          });
        else callbacksRef.current.onGroupDrop({ groupId: t.id, delta });
        end();
      },

      cancel(event?: PointerEvent) {
        const t = tracking.current;
        if (!t || (event && event.pointerId !== t.pointerId)) return;
        if (t.activated) {
          place({ x: 0, y: 0 });
          suppressNextClick();
        }
        end();
      },

      hold() {
        const t = tracking.current;
        if (!t || t.activated) return;
        end();
        // The finger is still down. Its release must not open the card.
        window.addEventListener("pointerup", suppressNextClick, { capture: true, once: true });
        callbacksRef.current.onNoteHold(t.id);
      },

      key(event: KeyboardEvent) {
        if (!tracking.current?.activated) return;
        // No board shortcut may run on cards that are in the air.
        event.stopPropagation();
        if (event.key !== "Escape") return;
        event.preventDefault();
        handlers.cancel();
      },
    };
  });

  const startTracking = useCallback(
    (type: DragType, id: string, shell: HTMLElement, event: React.PointerEvent) => {
      if (isSpacePanningRef.current || tracking.current) return;
      const selected = useUIStore.getState().selectedNoteIds;
      let ids = [id];
      if (type === "group") {
        const group = groupsRef.current?.find((item) => item.id === id);
        if (!group) return;
        ids = group.noteIds;
      } else if (selected.has(id)) ids = Array.from(selected);
      const box = canvasRef.current?.getBoundingClientRect();
      tracking.current = {
        id,
        type,
        pointerId: event.pointerId,
        touch: event.pointerType === "touch",
        holdTimer: null,
        shell,
        ids,
        moving: [],
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        canvas: box ?? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight },
        startViewport: { ...getLiveViewport() },
        activated: false,
        hoverGroupId: null,
        autoPanFrame: null,
        unsubscribe: null,
      };
      if (event.pointerType === "touch" && type === "note")
        tracking.current.holdTimer = setTimeout(handlers.hold, HOLD_MS);
      window.addEventListener("pointermove", handlers.move);
      window.addEventListener("pointerup", handlers.up);
      window.addEventListener("pointercancel", handlers.cancel);
      window.addEventListener("keydown", handlers.key, true);
    },
    [canvasRef, groupsRef, handlers, isSpacePanningRef],
  );

  useEffect(() => () => handlers.cancel(), [handlers]);

  return { activeId, startTracking, cancelDrag: handlers.cancel };
}
