import type { PointerEvent as ReactPointerEvent, SyntheticEvent } from "react";
import type { ResizeHandleId } from "@/lib/canvas-geometry";

const stop = (event: SyntheticEvent) => event.stopPropagation();
// Keep focus where it is, so arrow keys still move the card after a resize.
const keepFocus = (event: SyntheticEvent) => {
  event.preventDefault();
  event.stopPropagation();
};

/** Corner squares and invisible edge strips. Pointer only; a card also has a focusable grip. */
export function ResizeHandles({
  handles,
  onStart,
}: {
  handles: readonly ResizeHandleId[];
  onStart: (event: ReactPointerEvent<HTMLElement>, handle: ResizeHandleId) => void;
}) {
  return handles.map((handle) => (
    <span
      key={handle}
      aria-hidden
      data-handle={handle}
      className={handle.length === 1 ? "card-edge" : "card-handle"}
      onPointerDown={(event) => {
        if (event.button === 0) onStart(event, handle);
      }}
      onMouseDown={keepFocus}
      onClick={stop}
      onDoubleClick={stop}
    />
  ));
}
