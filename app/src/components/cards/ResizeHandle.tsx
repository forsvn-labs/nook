import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { beginResize, placeShell } from "@/components/canvas/resize-gesture";
import { ResizeHandles } from "@/components/canvas/ResizeHandles";
import { useCanvasStore } from "@/lib/canvas-store";
import { cardRect, clampCardSize, type Rect, type ResizeHandleId } from "@/lib/canvas-geometry";
import { noteKind, type NoteData } from "@/lib/note-context";
import { useUIStore } from "@/lib/store";

const OTHER_HANDLES = ["nw", "n", "ne", "e", "s", "sw", "w"] as const;
/** Below this size on screen, handles would cover the card. */
const MIN_SCREEN_SIZE = 40;

/**
 * Resize a card from any edge or corner. The bottom-right grip is a button:
 * it appears on hover, and arrow keys resize by 8px (Shift: 40px).
 */
export function ResizeHandle({
  note,
  onResize,
}: {
  note: NoteData;
  onResize: (id: string, rect: Rect) => void;
}) {
  const cancelRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelRef.current?.(), []);
  const { width, height } = cardRect(note);
  const showAll = useUIStore(
    (s) => s.selectedNoteIds.size === 1 && s.selectedNoteIds.has(note._id),
  );
  const inGroup = useUIStore((s) => s.selectedNoteIds.size > 1 && s.selectedNoteIds.has(note._id));
  const roomy = useCanvasStore((s) => Math.min(width, height) * s.zoom >= MIN_SCREEN_SIZE);
  const kind = noteKind(note);

  const start = useCallback(
    (event: ReactPointerEvent<HTMLElement>, handle: ResizeHandleId) => {
      const shell = event.currentTarget.closest("[data-note-id]");
      if (!(shell instanceof HTMLElement)) return;
      cancelRef.current?.();
      const ui = useUIStore.getState();
      if (!ui.selectedNoteIds.has(note._id)) ui.setSelectedNoteIds(new Set([note._id]));
      shell.classList.add("is-resizing");
      cancelRef.current = beginResize(event, handle, {
        start: cardRect(note),
        lockAspect: kind === "image" || kind === "video",
        preview: (rect) => placeShell(shell, rect),
        end: (rect) => {
          cancelRef.current = null;
          shell.classList.remove("is-resizing");
          if (rect) onResize(note._id, rect);
        },
      });
    },
    [note, kind, onResize],
  );

  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 40 : 8;
    const rect = cardRect(note);
    const next = { ...rect };
    if (event.key === "ArrowRight") next.width += step;
    else if (event.key === "ArrowLeft") next.width -= step;
    else if (event.key === "ArrowDown") next.height += step;
    else if (event.key === "ArrowUp") next.height -= step;
    else return;
    event.preventDefault();
    event.stopPropagation();
    next.width = clampCardSize(next.width);
    next.height = clampCardSize(next.height);
    if (next.width !== rect.width || next.height !== rect.height) onResize(note._id, next);
  };

  return (
    <>
      {showAll && roomy && <ResizeHandles handles={OTHER_HANDLES} onStart={start} />}
      <button
        type="button"
        aria-label={`Resize card, ${width} by ${height}. Use arrow keys to resize.`}
        className="card-resize-handle card-chrome"
        data-handle="se"
        hidden={!roomy || inGroup}
        onPointerDown={(event) => {
          if (event.button === 0) start(event, "se");
        }}
        onMouseDown={(event) => event.preventDefault()}
        onKeyDown={onKeyDown}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        <svg viewBox="0 0 12 12" aria-hidden className="h-3 w-3">
          <path
            d="M11 4 4 11M11 8 8 11"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </button>
    </>
  );
}
