import { useCallback, useEffect, useRef, type RefObject } from "react";
import { getLiveViewport, useCanvasStore } from "@/lib/canvas-store";
import { zoomAnchoredPan } from "@/lib/utils";
import { clampZoom, wheelZoomPixels, zoomByWheelPixels } from "@/lib/canvas-viewport";
import { focusCameFromPointer, suppressNextClick } from "@/lib/canvas-pointer";

/** Walk up from target — if we hit an interactive element before the canvas root, it's not background.
 *  Single walk replaces 5 separate `.closest()` DOM traversals. */
function isInteractiveSurface(el: HTMLElement): boolean {
  // Pointer capture and card borders can target the shell rather than its face.
  if (el.hasAttribute("data-note-id")) return true;
  const tag = el.tagName;
  if (tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA") return true;
  if (el.dataset.groupChrome === "true" || el.dataset.handle) return true;
  if (el.classList.contains("sticky-note") || el.classList.contains("note-edit-popup")) return true;
  if (el.classList.contains("canvas-card-face")) return true;
  if (el.isContentEditable) return true;
  return false;
}

export function isCanvasBackground(target: EventTarget | null): boolean {
  let el: HTMLElement | null = target instanceof HTMLElement ? target : null;
  while (el) {
    if (el.classList.contains("canvas-grid")) return true;
    if (isInteractiveSurface(el)) return false;
    el = el.parentElement;
  }
  return false;
}

/** Marquee starts on empty paper, not inside a drop space. */
export function isMarqueeBackground(target: EventTarget | null): boolean {
  let el: HTMLElement | null = target instanceof HTMLElement ? target : null;
  while (el) {
    if (el.dataset.groupId) return false;
    if (el.classList.contains("canvas-grid")) return true;
    if (isInteractiveSurface(el)) return false;
    el = el.parentElement;
  }
  return false;
}

/** True when the wheel should scroll card content (for example a data preview) instead of the canvas. */
function canScrollInside(
  target: EventTarget | null,
  root: HTMLElement,
  dx: number,
  dy: number,
): boolean {
  let el: HTMLElement | null = target instanceof HTMLElement ? target : null;
  while (el && el !== root) {
    if (
      el.dataset.wheelScroll !== undefined ||
      el.hasAttribute("data-radix-scroll-area-viewport")
    ) {
      const canY =
        dy !== 0 &&
        el.scrollHeight > el.clientHeight + 1 &&
        (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1);
      const canX =
        dx !== 0 &&
        el.scrollWidth > el.clientWidth + 1 &&
        (dx < 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
      if (canY || canX) return true;
    }
    el = el.parentElement;
  }
  return false;
}

/** Space pans, except where it already types, presses, or selects a card reached by Tab. */
function spacePans(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return true;
  if (target.isContentEditable) return false;
  if (target.hasAttribute("data-item") || target.classList.contains("distant-card"))
    return focusCameFromPointer();
  return !target.closest(
    'button, a, input, textarea, select, video, audio, [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="dialog"], [tabindex]:not(.canvas-grid)',
  );
}

export function useCanvasInteraction(canvasRef: RefObject<HTMLDivElement | null>) {
  const isPanningRef = useRef(false);
  const isSpacePanningRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number } | null>(null);
  const wheelRafRef = useRef<number | null>(null);
  const wheelIdleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wheelDeltaRef = useRef({
    panDeltaX: 0,
    panDeltaY: 0,
    zoomPixels: 0,
    zoomClientX: 0,
    zoomClientY: 0,
  });
  const touchPointsRef = useRef(new Map<number, { x: number; y: number }>());
  const touchGestureRef = useRef<
    | { type: "pan"; startX: number; startY: number; panX: number; panY: number }
    | { type: "pinch"; distance: number; worldX: number; worldY: number; zoom: number }
    | null
  >(null);

  const screenToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const { panX, panY, zoom } = getLiveViewport();
      return {
        x: (clientX - rect.left) / zoom - panX,
        y: (clientY - rect.top) / zoom - panY,
      };
    },
    [canvasRef],
  );

  const setInteracting = useCallback(
    (active: boolean) => {
      const el = canvasRef.current;
      if (!el) return;
      if (active) el.classList.add("canvas-interacting");
      else el.classList.remove("canvas-interacting");
    },
    [canvasRef],
  );

  const stopPanning = useCallback(() => {
    isPanningRef.current = false;
    panStartRef.current = null;
    canvasRef.current?.classList.remove("canvas-panning");
    setInteracting(false);
    useCanvasStore.getState().commitCanvas();
  }, [canvasRef, setInteracting]);

  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 1 || (e.button === 0 && isSpacePanningRef.current)) {
        e.preventDefault();
        isPanningRef.current = true;
        canvasRef.current?.classList.add("canvas-panning");
        setInteracting(true);
        panStartRef.current = { x: e.clientX, y: e.clientY };
        return true;
      }
      return false;
    },
    [canvasRef, setInteracting],
  );

  useEffect(() => {
    const onMove = (e: PointerEvent | MouseEvent) => {
      if (!isPanningRef.current || !panStartRef.current) return;
      // Move by the step since the last event, so a zoom in the middle of a pan
      // does not make the view jump.
      const last = panStartRef.current;
      const { panX, panY, zoom } = getLiveViewport();
      panStartRef.current = { x: e.clientX, y: e.clientY };
      useCanvasStore.getState().setCanvasLive({
        panX: panX + (e.clientX - last.x) / zoom,
        panY: panY + (e.clientY - last.y) / zoom,
      });
    };

    const onUp = () => {
      if (!isPanningRef.current) return;
      suppressNextClick();
      stopPanning();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [stopPanning]);

  const startTouchGesture = useCallback(() => {
    const points = Array.from(touchPointsRef.current.values());
    const { panX, panY, zoom } = getLiveViewport();
    if (points.length === 1) {
      touchGestureRef.current = {
        type: "pan",
        startX: points[0].x,
        startY: points[0].y,
        panX,
        panY,
      };
    } else if (points.length >= 2) {
      const [first, second] = points;
      const midpointX = (first.x + second.x) / 2;
      const midpointY = (first.y + second.y) / 2;
      touchGestureRef.current = {
        type: "pinch",
        distance: Math.hypot(second.x - first.x, second.y - first.y),
        worldX: midpointX / zoom - panX,
        worldY: midpointY / zoom - panY,
        zoom,
      };
    }
  }, []);

  /**
   * Track every finger, including one on a card. One finger pans from empty
   * canvas only. A second finger starts a pinch anywhere; `true` tells the
   * caller to drop a card drag the first finger may have started.
   */
  const handleCanvasPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (event.pointerType !== "touch") return false;
      // React also bubbles events here from a card's open dialog.
      if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target))
        return false;
      const rect = event.currentTarget.getBoundingClientRect();
      touchPointsRef.current.set(event.pointerId, {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
      const pinch = touchPointsRef.current.size >= 2;
      if (!pinch && !isCanvasBackground(event.target)) return false;
      event.preventDefault();
      for (const pointerId of touchPointsRef.current.keys()) {
        try {
          event.currentTarget.setPointerCapture(pointerId);
        } catch {
          /* the finger already left */
        }
      }
      startTouchGesture();
      setInteracting(true);
      return pinch;
    },
    [setInteracting, startTouchGesture],
  );

  const handleCanvasPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (!touchPointsRef.current.has(event.pointerId)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    touchPointsRef.current.set(event.pointerId, {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
    const points = Array.from(touchPointsRef.current.values());
    const gesture = touchGestureRef.current;
    if (!gesture) return;

    if (gesture.type === "pan" && points.length === 1) {
      const { zoom } = getLiveViewport();
      useCanvasStore.getState().setCanvasLive({
        panX: gesture.panX + (points[0].x - gesture.startX) / zoom,
        panY: gesture.panY + (points[0].y - gesture.startY) / zoom,
      });
    } else if (gesture.type === "pinch" && points.length >= 2) {
      const [first, second] = points;
      const midpointX = (first.x + second.x) / 2;
      const midpointY = (first.y + second.y) / 2;
      const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
      const zoom = clampZoom((gesture.zoom * distance) / Math.max(1, gesture.distance));
      useCanvasStore.getState().setCanvasLive({
        zoom,
        panX: midpointX / zoom - gesture.worldX,
        panY: midpointY / zoom - gesture.worldY,
      });
    }
  }, []);

  const handleCanvasPointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!touchPointsRef.current.delete(event.pointerId)) return;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      if (!touchGestureRef.current) return;
      if (touchPointsRef.current.size === 0) {
        touchGestureRef.current = null;
        setInteracting(false);
        useCanvasStore.getState().commitCanvas();
      } else {
        startTouchGesture();
      }
    },
    [setInteracting, startTouchGesture],
  );

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const live = (viewport: { zoom?: number; panX: number; panY: number }) => {
      setInteracting(true);
      useCanvasStore.getState().setCanvasLive(viewport);
      if (wheelIdleRef.current) clearTimeout(wheelIdleRef.current);
      wheelIdleRef.current = setTimeout(() => {
        wheelIdleRef.current = null;
        if (!isPanningRef.current && !touchGestureRef.current) setInteracting(false);
        useCanvasStore.getState().commitCanvas();
      }, 80);
    };
    const onCanvas = (target: EventTarget | null) => target instanceof Node && el.contains(target);
    // A pinch over the search or zoom controls must not zoom the whole page.
    const onChrome = (target: EventTarget | null) =>
      target instanceof Element && target.closest("[data-canvas-chrome]") !== null;

    const onWheel = (e: WheelEvent) => {
      const zooming = e.ctrlKey || e.metaKey;
      if (!onCanvas(e.target) && !(zooming && onChrome(e.target))) return;
      if (!zooming && canScrollInside(e.target, el, e.deltaX, e.deltaY)) return;
      e.preventDefault();
      const pending = wheelDeltaRef.current;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 800 : 1;

      if (zooming) {
        pending.zoomPixels += wheelZoomPixels(e.deltaY, e.deltaMode);
        pending.zoomClientX = e.clientX;
        pending.zoomClientY = e.clientY;
      } else if (e.shiftKey && e.deltaX === 0) {
        // A plain mouse wheel with Shift scrolls sideways.
        pending.panDeltaX += e.deltaY * unit;
      } else {
        pending.panDeltaX += e.deltaX * unit;
        pending.panDeltaY += e.deltaY * unit;
      }

      if (wheelRafRef.current !== null) return;
      wheelRafRef.current = requestAnimationFrame(() => {
        wheelRafRef.current = null;
        const p = wheelDeltaRef.current;
        const from = getLiveViewport();
        let { zoom, panX, panY } = from;
        if (p.zoomPixels !== 0) {
          const rect = el.getBoundingClientRect();
          zoom = zoomByWheelPixels(from.zoom, p.zoomPixels);
          ({ panX, panY } = zoomAnchoredPan(
            p.zoomClientX - rect.left,
            p.zoomClientY - rect.top,
            from.zoom,
            zoom,
            panX,
            panY,
          ));
        }
        live({ zoom, panX: panX - p.panDeltaX / zoom, panY: panY - p.panDeltaY / zoom });
        p.panDeltaX = 0;
        p.panDeltaY = 0;
        p.zoomPixels = 0;
      });
    };

    // Safari reports a trackpad pinch as gesture events instead of Ctrl + wheel.
    let gestureZoom = 1;
    const onGesture = (e: Event) => {
      if (!onCanvas(e.target) && !onChrome(e.target)) return;
      if (!("scale" in e && "clientX" in e && "clientY" in e)) return;
      e.preventDefault();
      // iPhone and iPad also send these for fingers. The pointer code handles those.
      if (touchPointsRef.current.size > 0) return;
      const from = getLiveViewport();
      if (e.type === "gesturestart") gestureZoom = from.zoom;
      const rect = el.getBoundingClientRect();
      const zoom = clampZoom(gestureZoom * Number(e.scale));
      live({
        zoom,
        ...zoomAnchoredPan(
          Number(e.clientX) - rect.left,
          Number(e.clientY) - rect.top,
          from.zoom,
          zoom,
          from.panX,
          from.panY,
        ),
      });
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("gesturestart", onGesture, { passive: false });
    window.addEventListener("gesturechange", onGesture, { passive: false });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("gesturestart", onGesture);
      window.removeEventListener("gesturechange", onGesture);
      if (wheelRafRef.current !== null) cancelAnimationFrame(wheelRafRef.current);
      if (wheelIdleRef.current) clearTimeout(wheelIdleRef.current);
    };
  }, [canvasRef, setInteracting]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    // Until the press starts a pan, keep the real hit target (including resize handles).
    // Mark just that element. Changing an inherited cursor restyles every card.
    let hovered: Element | null = null;
    const mark = (target: EventTarget | null) => {
      hovered?.removeAttribute("data-pan-cursor");
      hovered = target instanceof Element ? target : null;
      hovered?.setAttribute("data-pan-cursor", "");
    };
    const onOver = (event: PointerEvent) => mark(event.target);
    const onLeave = () => mark(null);
    const clearSpace = () => {
      isSpacePanningRef.current = false;
      el.removeEventListener("pointerover", onOver);
      el.removeEventListener("pointerleave", onLeave);
      mark(null);
    };
    const release = () => {
      clearSpace();
      if (isPanningRef.current) stopPanning();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.defaultPrevented) return;
      if (isSpacePanningRef.current) {
        e.preventDefault();
        return;
      }
      if (e.repeat || !spacePans(e.target)) return;
      e.preventDefault();
      isSpacePanningRef.current = true;
      el.addEventListener("pointerover", onOver);
      el.addEventListener("pointerleave", onLeave);
      const path = el.querySelectorAll(":hover");
      mark(path[path.length - 1] ?? (el.matches(":hover") ? el : null));
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && isSpacePanningRef.current) release();
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    // The key-up goes to the other window after Cmd-Tab. Do not stay in pan mode.
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", release);
      clearSpace();
    };
  }, [canvasRef, stopPanning]);

  return {
    isSpacePanningRef,
    screenToCanvas,
    handleCanvasMouseDown,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
  };
}
