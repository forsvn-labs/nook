import type { PointerEvent as ReactPointerEvent } from "react";
import { getLiveViewport, subscribeLiveViewport } from "@/lib/canvas-store";
import {
  resizeRect,
  unionRect,
  worldDeltaBetween,
  type Rect,
  type ResizeHandleId,
  type Size,
} from "@/lib/canvas-geometry";

interface ResizeGesture {
  start: Rect;
  /** Keep proportions unless Shift is held. Without it, Shift locks them. */
  lockAspect?: boolean;
  /** Proportions stay locked, with or without Shift. */
  alwaysLocked?: boolean;
  min?: Size;
  max?: number;
  preview: (rect: Rect) => void;
  /** Receives null when Escape or the browser cancels the gesture. */
  end: (rect: Rect | null) => void;
}

/**
 * Follow one pointer from a resize handle until release. Previews run outside
 * React; the caller commits once in `end`. Returns a function that cancels.
 */
export function beginResize(
  event: ReactPointerEvent<HTMLElement>,
  handle: ResizeHandleId,
  gesture: ResizeGesture,
): () => void {
  event.stopPropagation();
  event.preventDefault();
  const { pointerId, currentTarget: target } = event;
  const canvas = target.closest(".canvas-grid");
  const box = canvas?.getBoundingClientRect();
  const left = box?.left ?? 0;
  const top = box?.top ?? 0;
  const startViewport = { ...getLiveViewport() };
  const from = { x: event.clientX - left, y: event.clientY - top };
  let point = from;
  let shift = event.shiftKey;
  let alt = event.altKey;
  let latest = gesture.start;
  try {
    target.setPointerCapture(pointerId);
  } catch {
    /* window listeners still finish the gesture */
  }
  canvas?.classList.add("canvas-resizing");

  const update = () => {
    const delta = worldDeltaBetween(from, startViewport, point, getLiveViewport());
    latest = resizeRect(gesture.start, handle, delta, {
      aspect: gesture.alwaysLocked || Boolean(gesture.lockAspect) !== shift,
      center: alt,
      min: gesture.min,
      max: gesture.max,
    });
    gesture.preview(latest);
  };
  const finish = (commit: boolean) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", key, true);
    window.removeEventListener("keyup", key, true);
    unsubscribe();
    canvas?.classList.remove("canvas-resizing");
    const { start } = gesture;
    const changed =
      latest.x !== start.x ||
      latest.y !== start.y ||
      latest.width !== start.width ||
      latest.height !== start.height;
    if (!commit || !changed) gesture.preview(start);
    gesture.end(commit && changed ? latest : null);
  };
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    point = { x: ev.clientX - left, y: ev.clientY - top };
    shift = ev.shiftKey;
    alt = ev.altKey;
    update();
  };
  const up = (ev: PointerEvent) => {
    if (ev.pointerId === pointerId) finish(true);
  };
  const cancel = (ev: PointerEvent) => {
    if (ev.pointerId === pointerId) finish(false);
  };
  const key = (ev: KeyboardEvent) => {
    // No board shortcut may run while a card is changing size.
    ev.stopPropagation();
    if (ev.key === "Escape" && ev.type === "keydown") {
      ev.preventDefault();
      finish(false);
    } else if (ev.key === "Shift" || ev.key === "Alt") {
      ev.preventDefault();
      shift = ev.shiftKey;
      alt = ev.altKey;
      update();
    }
  };
  const unsubscribe = subscribeLiveViewport(update);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("keydown", key, true);
  window.addEventListener("keyup", key, true);
  return () => finish(false);
}

export function placeShell(shell: HTMLElement, rect: Rect) {
  shell.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
  shell.style.width = `${rect.width}px`;
  shell.style.height = `${rect.height}px`;
}

/** Reset the drag preview without moving the frame of a different selection. */
export function restoreResizePreview(
  canvas: HTMLElement,
  saved: ReadonlyMap<string, Rect>,
  selected: ReadonlySet<string>,
) {
  for (const shell of canvas.querySelectorAll<HTMLElement>("[data-note-id]")) {
    const rect = saved.get(shell.dataset.noteId);
    if (rect) placeShell(shell, rect);
  }
  const frame = canvas.querySelector<HTMLElement>(".selection-box");
  if (frame && selected.size === saved.size && [...selected].every((id) => saved.has(id))) {
    const box = unionRect([...saved.values()]);
    if (box) placeShell(frame, box);
  }
}
