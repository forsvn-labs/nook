import { useCallback, useRef, useState } from "react";
import { getLiveViewport } from "@/lib/canvas-store";
import type { CanvasGroup } from "@/lib/group-store";

const MIN_WIDTH = 240;
const MIN_HEIGHT = 200;
const MAX_SIZE = 2400;

export function GroupFrame({
  group,
  onRename,
  onDelete,
  onPointerDown,
  onResize,
}: {
  group: CanvasGroup;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onPointerDown: (event: React.PointerEvent<HTMLElement>, group: CanvasGroup) => void;
  onResize: (id: string, width: number, height: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const titleRef = useRef(group.title);

  const commit = useCallback(() => {
    setEditing(false);
    onRename(group.id, titleRef.current);
  }, [group.id, onRename]);

  const onResizePointerDown = useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const startW = group.width;
    const startH = group.height;
    const target = event.currentTarget;
    const shell = target.closest("[data-group-id]");
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      /* capture is best-effort */
    }

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== event.pointerId) return;
      const zoom = getLiveViewport().zoom;
      const width = Math.min(MAX_SIZE, Math.max(MIN_WIDTH, startW + (ev.clientX - startX) / zoom));
      const height = Math.min(MAX_SIZE, Math.max(MIN_HEIGHT, startH + (ev.clientY - startY) / zoom));
      if (shell instanceof HTMLElement) {
        shell.style.width = `${width}px`;
        shell.style.height = `${height}px`;
      }
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== event.pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const zoom = getLiveViewport().zoom;
      const width = Math.round(Math.min(MAX_SIZE, Math.max(MIN_WIDTH, startW + (ev.clientX - startX) / zoom)));
      const height = Math.round(Math.min(MAX_SIZE, Math.max(MIN_HEIGHT, startH + (ev.clientY - startY) / zoom)));
      onResize(group.id, width, height);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }, [group.id, group.width, group.height, onResize]);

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
        onPointerDown={(event) => {
          if (editing) return;
          onPointerDown(event, group);
        }}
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
              if (event.key === "Escape") setEditing(false);
            }}
          />
        ) : (
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left font-[family-name:var(--font-display)] text-sm"
            onDoubleClick={(event) => {
              event.stopPropagation();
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
      <button
        type="button"
        aria-label="Resize space"
        className="absolute bottom-1 right-1 z-20 h-4 w-4 cursor-nwse-resize rounded-sm border-[1.5px] border-border bg-card"
        onPointerDown={onResizePointerDown}
      />
    </div>
  );
}
