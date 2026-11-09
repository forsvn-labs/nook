import { useCallback, useEffect, useRef, type RefObject } from 'react';
import {
  getLiveViewport,
  useCanvasStore,
} from '@/lib/canvas-store';
import { MIN_ZOOM, MAX_ZOOM } from '@/lib/constants';
import { zoomAnchoredPan } from '@/lib/utils';
import { zoomByWheelDelta } from '@/lib/canvas-viewport';

/** Walk up from target — if we hit an interactive element before the canvas root, it's not background.
 *  Single walk replaces 5 separate `.closest()` DOM traversals. */
function isInteractiveSurface(el: HTMLElement): boolean {
  // Pointer capture and card borders can target the shell rather than its face.
  if (el.hasAttribute('data-note-id')) return true;
  const tag = el.tagName;
  if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return true;
  if (el.dataset.groupChrome === 'true') return true;
  if (el.classList.contains('sticky-note') || el.classList.contains('note-edit-popup')) return true;
  if (el.classList.contains('canvas-card-face')) return true;
  if (el.isContentEditable) return true;
  return false;
}

export function isCanvasBackground(target: EventTarget | null): boolean {
  let el: HTMLElement | null = target instanceof HTMLElement ? target : null;
  while (el) {
    if (el.classList.contains('canvas-grid')) return true;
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
    if (el.classList.contains('canvas-grid')) return true;
    if (isInteractiveSurface(el)) return false;
    el = el.parentElement;
  }
  return false;
}

/** True when the wheel should scroll card content (for example a data preview) instead of the canvas. */
function canScrollInside(target: EventTarget | null, root: HTMLElement, dx: number, dy: number): boolean {
  let el: HTMLElement | null = target instanceof HTMLElement ? target : null;
  while (el && el !== root) {
    if (el.dataset.wheelScroll !== undefined || el.hasAttribute('data-radix-scroll-area-viewport')) {
      const canY = dy !== 0 && el.scrollHeight > el.clientHeight + 1 &&
        (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1);
      const canX = dx !== 0 && el.scrollWidth > el.clientWidth + 1 &&
        (dx < 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
      if (canY || canX) return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function useCanvasInteraction(canvasRef: RefObject<HTMLDivElement | null>) {
  const isPanningRef = useRef(false);
  const isSpacePanningRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const panPointerIdRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const wheelRafRef = useRef<number | null>(null);
  const wheelIdleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wheelDeltaRef = useRef({
    panDeltaX: 0, panDeltaY: 0,
    zoomDeltaY: 0, zoomDeltaMode: 0, zoomClientX: 0, zoomClientY: 0,
  });
  const touchPointsRef = useRef(new Map<number, { x: number; y: number }>());
  const touchGestureRef = useRef<
    | { type: 'pan'; startX: number; startY: number; panX: number; panY: number }
    | { type: 'pinch'; distance: number; worldX: number; worldY: number; zoom: number }
    | null
  >(null);

  const screenToCanvas = useCallback((clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const { panX, panY, zoom } = getLiveViewport();
    return {
      x: (clientX - rect.left) / zoom - panX,
      y: (clientY - rect.top) / zoom - panY,
    };
  }, [canvasRef]);

  const updateCursor = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    if (isPanningRef.current || isSpacePanningRef.current) {
      el.classList.add('cursor-grabbing');
      el.classList.remove('cursor-default');
    } else {
      el.classList.remove('cursor-grabbing');
      el.classList.add('cursor-default');
    }
  }, [canvasRef]);

  const setInteracting = useCallback((active: boolean) => {
    const el = canvasRef.current;
    if (!el) return;
    if (active) el.classList.add('canvas-interacting');
    else el.classList.remove('canvas-interacting');
  }, [canvasRef]);

  const stopPanning = useCallback(() => {
    if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    isPanningRef.current = false;
    panStartRef.current = null;
    panPointerIdRef.current = null;
    updateCursor();
    setInteracting(false);
    useCanvasStore.getState().commitCanvas();
  }, [updateCursor, setInteracting]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && isSpacePanningRef.current)) {
      e.preventDefault();
      isPanningRef.current = true;
      panPointerIdRef.current = null;
      updateCursor();
      setInteracting(true);
      const { panX, panY } = getLiveViewport();
      panStartRef.current = { x: e.clientX, y: e.clientY, panX, panY };
      return true;
    }
    return false;
  }, [updateCursor, setInteracting]);

  useEffect(() => {
    const onMove = (e: PointerEvent | MouseEvent) => {
      if (!isPanningRef.current || !panStartRef.current) return;
      if ('pointerId' in e && panPointerIdRef.current !== null && e.pointerId !== panPointerIdRef.current) {
        return;
      }
      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (!panStartRef.current) return;
        const dx = clientX - panStartRef.current.x;
        const dy = clientY - panStartRef.current.y;
        const zoom = getLiveViewport().zoom;
        useCanvasStore.getState().setCanvasLive({
          panX: panStartRef.current.panX + dx / zoom,
          panY: panStartRef.current.panY + dy / zoom,
        });
      });
    };

    const onUp = () => {
      if (isPanningRef.current) stopPanning();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('mouseup', onUp);
    };
  }, [stopPanning]);

  const handleCanvasMouseUp = useCallback(() => {
    if (isPanningRef.current) stopPanning();
  }, [stopPanning]);
  const handleMouseLeave = useCallback(() => {
    // Keep panning if the pointer leaves the canvas; window listeners finish the gesture.
  }, []);

  const startTouchGesture = useCallback(() => {
    const points = Array.from(touchPointsRef.current.values());
    const { panX, panY, zoom } = getLiveViewport();
    if (points.length === 1) {
      touchGestureRef.current = {
        type: 'pan',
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
        type: 'pinch',
        distance: Math.hypot(second.x - first.x, second.y - first.y),
        worldX: midpointX / zoom - panX,
        worldY: midpointY / zoom - panY,
        zoom,
      };
    }
  }, []);

  const handleCanvasPointerDown = useCallback((event: React.PointerEvent) => {
    if (event.pointerType !== 'touch' || !isCanvasBackground(event.target)) return false;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    touchPointsRef.current.set(event.pointerId, {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
    startTouchGesture();
    setInteracting(true);
    return true;
  }, [setInteracting, startTouchGesture]);

  const handleCanvasPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (!touchPointsRef.current.has(event.pointerId)) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    touchPointsRef.current.set(event.pointerId, {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
    const points = Array.from(touchPointsRef.current.values());
    const gesture = touchGestureRef.current;
    if (!gesture) return;

    if (gesture.type === 'pan' && points.length === 1) {
      const { zoom } = getLiveViewport();
      useCanvasStore.getState().setCanvasLive({
        panX: gesture.panX + (points[0].x - gesture.startX) / zoom,
        panY: gesture.panY + (points[0].y - gesture.startY) / zoom,
      });
    } else if (gesture.type === 'pinch' && points.length >= 2) {
      const [first, second] = points;
      const midpointX = (first.x + second.x) / 2;
      const midpointY = (first.y + second.y) / 2;
      const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, gesture.zoom * distance / Math.max(1, gesture.distance)));
      useCanvasStore.getState().setCanvasLive({
        zoom,
        panX: midpointX / zoom - gesture.worldX,
        panY: midpointY / zoom - gesture.worldY,
      });
    }
  }, []);

  const handleCanvasPointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (!touchPointsRef.current.delete(event.pointerId)) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (touchPointsRef.current.size === 0) {
      touchGestureRef.current = null;
      setInteracting(false);
      useCanvasStore.getState().commitCanvas();
    } else {
      startTouchGesture();
    }
  }, [setInteracting, startTouchGesture]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      const zooming = e.ctrlKey || e.metaKey;
      if (!zooming && canScrollInside(e.target, el, e.deltaX, e.deltaY)) return;
      e.preventDefault();
      const pending = wheelDeltaRef.current;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 800 : 1;

      if (zooming) {
        pending.zoomDeltaY += e.deltaY;
        pending.zoomDeltaMode = e.deltaMode;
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
        const hasZoom = p.zoomDeltaY !== 0;
        const hasPan = p.panDeltaX !== 0 || p.panDeltaY !== 0;
        if (!hasZoom && !hasPan) return;

        const { zoom, panX, panY } = getLiveViewport();
        let newZoom = zoom;
        let newPanX = panX;
        let newPanY = panY;

        if (hasZoom) {
          const rect = el.getBoundingClientRect();
          const cursorX = p.zoomClientX - rect.left;
          const cursorY = p.zoomClientY - rect.top;
          newZoom = zoomByWheelDelta(zoom, p.zoomDeltaY, p.zoomDeltaMode);
          const pan = zoomAnchoredPan(cursorX, cursorY, zoom, newZoom, panX, panY);
          newPanX = pan.panX;
          newPanY = pan.panY;
        }

        if (hasPan) {
          newPanX -= p.panDeltaX / newZoom;
          newPanY -= p.panDeltaY / newZoom;
        }

        useCanvasStore.getState().setCanvasLive({ zoom: newZoom, panX: newPanX, panY: newPanY });
        if (wheelIdleRef.current) clearTimeout(wheelIdleRef.current);
        wheelIdleRef.current = setTimeout(() => {
          wheelIdleRef.current = null;
          useCanvasStore.getState().commitCanvas();
        }, 80);

        p.panDeltaX = 0;
        p.panDeltaY = 0;
        p.zoomDeltaY = 0;
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (wheelRafRef.current !== null) cancelAnimationFrame(wheelRafRef.current);
      if (wheelIdleRef.current) clearTimeout(wheelIdleRef.current);
    };
  }, [canvasRef]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      const editing = target instanceof HTMLElement && target.isContentEditable;
      const control = target instanceof HTMLElement &&
        target.closest('button, a, input, textarea, select, [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="dialog"], [tabindex]:not(.canvas-grid)');
      if (e.code === 'Space' && !e.repeat && !control && !editing) {
        e.preventDefault();
        isSpacePanningRef.current = true;
        updateCursor();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePanningRef.current = false;
        if (isPanningRef.current) stopPanning();
        else updateCursor();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [updateCursor, stopPanning]);

  return {
    isSpacePanningRef,
    screenToCanvas,
    handleCanvasMouseDown,
    handleCanvasMouseUp,
    handleMouseLeave,
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
  };
}
