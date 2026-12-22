import { useCallback, useEffect, useRef, useState } from "react";
import { RESIZE_HANDLES, type Rect, type ResizeHandleId } from "@/lib/canvas-geometry";
import { beginResize, placeShell } from "./resize-gesture";
import { ResizeHandles } from "./ResizeHandles";
import type { CanvasGroup } from "@/lib/group-store";

const MIN_SIZE = { width: 240, height: 200 };
const MAX_SIZE = 6000;

export function GroupFrame({
  group,
  onRename,
  onDelete,
  onResize,
}: {
  group: CanvasGroup;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onResize: (id: string, rect: Rect) => void;
}) {
  const [editing, setEditing] = useState(false);
  const titleRef = useRef(group.title);

  const commit = useCallback(() => {
    setEditing(false);
    if (titleRef.current.trim() !== group.title) onRename(group.id, titleRef.current);
  }, [group.id, group.title, onRename]);

  const cancelRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelRef.current?.(), []);
  const startResize = (event: React.PointerEvent<HTMLElement>, handle: ResizeHandleId) => {
    const shell = event.currentTarget.closest("[data-group-id]");
    if (!(shell instanceof HTMLElement)) return;
    cancelRef.current?.();
    cancelRef.current = beginResize(event, handle, {
      start: { x: group.x, y: group.y, width: group.width, height: group.height },
      min: MIN_SIZE,
      max: MAX_SIZE,
      preview: (rect) => placeShell(shell, rect),
      end: (rect) => {
        cancelRef.current = null;
        if (rect) onResize(group.id, rect);
      },
    });
  };

  return (
    <div
      data-group-id={group.id}
      className="canvas-space absolute left-0 top-0"
      style={{
        width: group.width,
        height: group.height,
        transform: `translate3d(${group.x}px, ${group.y}px, 0)`,
        zIndex: 0,
      }}
    >
      <div
        data-group-chrome="true"
        className="canvas-space-chrome flex items-center gap-2 px-3 py-1.5"
      >
        {editing ? (
          <input
            className="h-7 min-w-0 flex-1 bg-transparent font-[family-name:var(--font-display)] text-sm outline-none"
            defaultValue={group.title}
            aria-label="Space name"
            autoFocus
            onPointerDown={(event) => event.stopPropagation()}
            onChange={(event) => {
              titleRef.current = event.target.value;
            }}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") commit();
              if (event.key !== "Escape") return;
              titleRef.current = group.title;
              setEditing(false);
            }}
          />
        ) : (
          <button
            type="button"
            data-card-open=""
            className="min-w-0 flex-1 truncate text-left font-[family-name:var(--font-display)] text-sm"
            onDoubleClick={(event) => {
              event.stopPropagation();
              titleRef.current = group.title;
              setEditing(true);
            }}
          >
            {group.title}
          </button>
        )}
        <button
          type="button"
          className="notebook-tool h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive"
          aria-label="Remove space"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onDelete(group.id);
          }}
        >
          remove
        </button>
      </div>
      <p className="pointer-events-none px-3 pb-2 text-[11px] text-muted-foreground">
        Drop cards here.
      </p>
      <ResizeHandles handles={RESIZE_HANDLES} onStart={startResize} />
    </div>
  );
}
