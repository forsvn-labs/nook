import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { getLiveViewport } from "@/lib/canvas-store";
import type { NoteData } from "@/lib/note-context";

const MIN = 160;
const MAX = 800;

export function ResizeHandle({
  note,
  onResize,
}: {
  note: NoteData;
  onResize: (id: string, width: number, height: number) => void;
}) {
  const dragging = useRef(false);

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    event.preventDefault();
    dragging.current = true;
    const startX = event.clientX;
    const startY = event.clientY;
    const startW = note.width;
    const startH = note.height;
    const target = event.currentTarget;
    const shell = target.closest("[data-note-id]");
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      /* capture is best-effort */
    }

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== event.pointerId) return;
      const zoom = getLiveViewport().zoom;
      const width = Math.min(MAX, Math.max(MIN, startW + (ev.clientX - startX) / zoom));
      const height = Math.min(MAX, Math.max(MIN, startH + (ev.clientY - startY) / zoom));
      if (shell instanceof HTMLElement) {
        shell.style.width = `${width}px`;
        shell.style.height = `${height}px`;
      }
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== event.pointerId) return;
      dragging.current = false;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const zoom = getLiveViewport().zoom;
      const width = Math.round(Math.min(MAX, Math.max(MIN, startW + (ev.clientX - startX) / zoom)));
      const height = Math.round(Math.min(MAX, Math.max(MIN, startH + (ev.clientY - startY) / zoom)));
      onResize(note._id, width, height);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }, [note._id, note.width, note.height, onResize]);

  return (
    <button
      type="button"
      aria-label="Resize card"
      className="absolute bottom-1 right-1 z-20 h-4 w-4 cursor-nwse-resize rounded-sm border-[1.5px] border-border bg-card opacity-0 shadow-xs group-hover:opacity-100 group-focus-within:opacity-100"
      onPointerDown={onPointerDown}
    />
  );
}
