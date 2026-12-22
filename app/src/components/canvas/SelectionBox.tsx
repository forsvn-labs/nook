import { useEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from "react";
import {
  cardRect,
  scaleRects,
  unionRect,
  type Rect,
  type ResizeCorner,
  type ResizeHandleId,
} from "@/lib/canvas-geometry";
import type { NoteData } from "@/lib/note-context";
import { useUIStore } from "@/lib/store";
import { beginResize, placeShell } from "./resize-gesture";
import { ResizeHandles } from "./ResizeHandles";

const CORNERS = ["nw", "ne", "se", "sw"] as const;
const isCorner = (handle: ResizeHandleId): handle is ResizeCorner => handle.length === 2;

/** Frame around two or more selected cards. Its corners scale them as one picture. */
export function SelectionBox({
  notes,
  onResize,
}: {
  notes: NoteData[];
  onResize: (rects: Map<string, Rect>) => void;
}) {
  const selected = useUIStore((s) => s.selectedNoteIds);
  const frame = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelRef.current?.(), []);
  const cards = useMemo(
    () => (selected.size > 1 ? notes.filter((note) => selected.has(note._id)) : []),
    [notes, selected],
  );
  const box = useMemo(() => unionRect(cards.map(cardRect)), [cards]);
  if (!box || cards.length < 2) return null;

  const start = (event: ReactPointerEvent<HTMLElement>, handle: ResizeHandleId) => {
    const element = frame.current;
    if (!element || !isCorner(handle)) return;
    cancelRef.current?.();
    const rects = cards.map(cardRect);
    const shells = cards.map((note) =>
      document.querySelector<HTMLElement>(`[data-note-id="${CSS.escape(note._id)}"]`),
    );
    const scaled = (rect: Rect) => scaleRects(rects, handle, rect.width / box.width);
    shells.forEach((shell) => shell?.classList.add("is-resizing"));
    cancelRef.current = beginResize(event, handle, {
      start: box,
      alwaysLocked: true,
      // The cards' own limits stop the scale. The frame has none.
      min: { width: 1, height: 1 },
      max: Number.MAX_SAFE_INTEGER,
      preview: (rect) => {
        const next = scaled(rect);
        next.forEach((item, index) => {
          const shell = shells[index];
          if (shell) placeShell(shell, item);
        });
        const outer = unionRect(next);
        if (outer) placeShell(element, outer);
      },
      end: (rect) => {
        cancelRef.current = null;
        shells.forEach((shell) => shell?.classList.remove("is-resizing"));
        if (!rect) return;
        const next = scaled(rect);
        onResize(new Map(cards.map((note, index) => [note._id, next[index]])));
      },
    });
  };

  return (
    <div
      ref={frame}
      className="selection-box"
      style={{
        width: box.width,
        height: box.height,
        transform: `translate3d(${box.x}px, ${box.y}px, 0)`,
      }}
    >
      <ResizeHandles handles={CORNERS} onStart={start} />
    </div>
  );
}
