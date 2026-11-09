import { useCallback, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { getLiveViewport } from "@/lib/canvas-store";
import { cardSize, clampCardSize, resizeFromPointer } from "@/lib/canvas-geometry";
import type { NoteData } from "@/lib/note-context";

/**
 * Bottom-right resize grip. Pointer resizing previews on the shell without
 * React renders and commits once on release. Escape or pointer cancel restores
 * the previous size. Arrow keys resize by 8px (Shift: 40px) for keyboard users.
 */
export function ResizeHandle({
  note,
  onResize,
}: {
  note: NoteData;
  onResize: (id: string, width: number, height: number) => void;
}) {
  const cleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanupRef.current?.(), []);

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    cleanupRef.current?.();
    const start = cardSize(note);
    const startX = event.clientX;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    const target = event.currentTarget;
    const shell = target.closest("[data-note-id]");
    if (!(shell instanceof HTMLElement)) return;
    try {
      target.setPointerCapture(pointerId);
    } catch {
      /* capture is best-effort */
    }
    shell.classList.add("is-resizing");
    let latest = start;

    const apply = (size: { width: number; height: number }) => {
      shell.style.width = `${size.width}px`;
      shell.style.height = `${size.height}px`;
    };
    const finish = (commit: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      shell.classList.remove("is-resizing");
      cleanupRef.current = null;
      if (!commit || (latest.width === start.width && latest.height === start.height)) {
        apply(start);
        return;
      }
      onResize(note._id, latest.width, latest.height);
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      latest = resizeFromPointer(start, { x: ev.clientX - startX, y: ev.clientY - startY }, getLiveViewport().zoom);
      apply(latest);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      finish(true);
    };
    const cancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      finish(false);
    };
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      finish(false);
    };
    cleanupRef.current = () => finish(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key, true);
  }, [note, onResize]);

  const onKeyDown = useCallback((event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 40 : 8;
    const size = cardSize(note);
    let { width, height } = size;
    if (event.key === "ArrowRight") width += step;
    else if (event.key === "ArrowLeft") width -= step;
    else if (event.key === "ArrowDown") height += step;
    else if (event.key === "ArrowUp") height -= step;
    else return;
    event.preventDefault();
    event.stopPropagation();
    width = clampCardSize(width);
    height = clampCardSize(height);
    if (width !== size.width || height !== size.height) onResize(note._id, width, height);
  }, [note, onResize]);

  const { width, height } = cardSize(note);
  return (
    <button
      type="button"
      aria-label={`Resize card, ${width} by ${height}. Use arrow keys to resize.`}
      className="card-resize-handle card-chrome"
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <svg viewBox="0 0 12 12" aria-hidden className="h-3 w-3">
        <path d="M11 4 4 11M11 8 8 11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" fill="none" />
      </svg>
    </button>
  );
}
