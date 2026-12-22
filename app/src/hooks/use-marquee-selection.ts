import { useCallback, useEffect, useRef } from "react";
import { useUIStore } from "@/lib/store";
import { MARQUEE_ACTIVATION_DIST_SQ } from "@/lib/constants";
import { cardsInBounds } from "@/lib/canvas-geometry";
import type { NoteData } from "@/lib/note-context";

function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const id of a) {
    if (!b.has(id)) return false;
  }
  return true;
}

export function useMarqueeSelection(
  screenToCanvas: (clientX: number, clientY: number) => { x: number; y: number },
  notes: NoteData[],
  canvasContainerRef: React.RefObject<HTMLDivElement | null>,
) {
  const clearSelection = useUIStore((state) => state.clearSelection);
  const setSelectedNoteIds = useUIStore((state) => state.setSelectedNoteIds);

  const isMarqueeRef = useRef(false);
  const marqueeStartRef = useRef<{ x: number; y: number; clientX: number; clientY: number } | null>(
    null,
  );
  const restoreRef = useRef<Set<string>>(new Set());
  const marqueePreSelectionRef = useRef<Set<string>>(new Set());
  const prevBoundsRef = useRef({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
  const notesRef = useRef(notes);
  notesRef.current = notes;
  // Imperative DOM element for the marquee rectangle
  const marqueeDivRef = useRef<HTMLDivElement | null>(null);

  const getOrCreateMarqueeDiv = useCallback(() => {
    if (marqueeDivRef.current) return marqueeDivRef.current;
    const div = document.createElement("div");
    div.className = "canvas-marquee pointer-events-none absolute";
    div.style.display = "none";
    canvasContainerRef.current?.appendChild(div);
    marqueeDivRef.current = div;
    return div;
  }, [canvasContainerRef]);

  const removeMarqueeDiv = useCallback(() => {
    if (marqueeDivRef.current) {
      marqueeDivRef.current.remove();
      marqueeDivRef.current = null;
    }
  }, []);

  const startMarquee = useCallback(
    (e: React.MouseEvent) => {
      const pos = screenToCanvas(e.clientX, e.clientY);
      marqueeStartRef.current = { ...pos, clientX: e.clientX, clientY: e.clientY };
      restoreRef.current = useUIStore.getState().selectedNoteIds;
      isMarqueeRef.current = false;

      if (e.shiftKey) {
        marqueePreSelectionRef.current = new Set(useUIStore.getState().selectedNoteIds);
      } else {
        marqueePreSelectionRef.current = new Set();
        clearSelection();
      }
    },
    [screenToCanvas, clearSelection],
  );

  useEffect(() => {
    // We check marqueeStartRef in the handlers — effect always runs
    let rafId: number | null = null;

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!marqueeStartRef.current) return;
      const clientX = e.clientX;
      const clientY = e.clientY;

      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const start = marqueeStartRef.current;
        if (!start) return;
        const pos = screenToCanvas(clientX, clientY);

        if (!isMarqueeRef.current) {
          const dx = clientX - start.clientX;
          const dy = clientY - start.clientY;
          if (dx * dx + dy * dy > MARQUEE_ACTIVATION_DIST_SQ) {
            isMarqueeRef.current = true;
          }
        }

        const minX = Math.min(start.x, pos.x);
        const minY = Math.min(start.y, pos.y);
        const maxX = Math.max(start.x, pos.x);
        const maxY = Math.max(start.y, pos.y);

        // Update marquee div position
        if (isMarqueeRef.current) {
          const div = getOrCreateMarqueeDiv();
          const width = maxX - minX;
          const height = maxY - minY;
          div.style.cssText = `left:${minX}px;top:${minY}px;width:${width}px;height:${height}px`;
        }

        // Skip hit-test if bounds haven't changed meaningfully
        const pb = prevBoundsRef.current;
        const boundsChanged =
          Math.abs(minX - pb.minX) > 2 ||
          Math.abs(minY - pb.minY) > 2 ||
          Math.abs(maxX - pb.maxX) > 2 ||
          Math.abs(maxY - pb.maxY) > 2;
        if (!boundsChanged) return;
        prevBoundsRef.current = { minX, minY, maxX, maxY };

        const hits = new Set(marqueePreSelectionRef.current);
        if (isMarqueeRef.current) {
          for (const id of cardsInBounds(notesRef.current, { minX, minY, maxX, maxY }))
            hits.add(id);
        }
        const currentSelection = useUIStore.getState().selectedNoteIds;
        if (!setsEqual(hits, currentSelection)) {
          setSelectedNoteIds(hits);
        }
      });
    };

    const handleWindowMouseUp = () => {
      if (!marqueeStartRef.current) return;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      marqueeStartRef.current = null;
      isMarqueeRef.current = false;
      removeMarqueeDiv();
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !isMarqueeRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      setSelectedNoteIds(restoreRef.current);
      handleWindowMouseUp();
    };

    window.addEventListener("keydown", handleKey, true);
    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKey, true);
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
      removeMarqueeDiv();
    };
  }, [screenToCanvas, setSelectedNoteIds, getOrCreateMarqueeDiv, removeMarqueeDiv]);

  return {
    startMarquee,
  };
}
