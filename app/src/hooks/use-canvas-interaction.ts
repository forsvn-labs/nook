import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useCanvasStore } from '@/lib/canvas-store';
import { MIN_ZOOM, MAX_ZOOM } from '@/lib/constants';
import { zoomAnchoredPan } from '@/lib/utils';

/** Walk up from target — if we hit an interactive element before the canvas root, it's not background.
 *  Single walk replaces 5 separate `.closest()` DOM traversals. */
export function isCanvasBackground(target: EventTarget | null): boolean {
  let el: HTMLElement | null = target instanceof HTMLElement ? target : null;
  while (el) {
    // Check if this element is the canvas root (has our grid class)
    if (el.classList.contains('canvas-grid')) return true;
    // Check interactive elements in a single pass
    const tag = el.tagName;
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return false;
    if (el.classList.contains('sticky-note') || el.classList.contains('note-edit-popup')) return false;
    if (el.isContentEditable) return false;
    el = el.parentElement;
  }
  return false;
}

export function useCanvasInteraction(canvasRef: RefObject<HTMLDivElement | null>) {
  const isPanningRef = useRef(false);
  const isSpacePanningRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  // Separate zoom and pan accumulators to handle mixed wheel events within one RAF frame
  const wheelRafRef = useRef<number | null>(null);
  const wheelDeltaRef = useRef({
    panDeltaX: 0, panDeltaY: 0,
    zoomDeltaY: 0, zoomClientX: 0, zoomClientY: 0,
  });
  const touchPointsRef = useRef(new Map<number, { x: number; y: number }>());
  const touchGestureRef = useRef<
    | { type: 'pan'; startX: number; startY: number; panX: number; panY: number }
    | { type: 'pinch'; distance: number; worldX: number; worldY: number; zoom: number }
    | null
  >(null);

  const setCanvas = useCanvasStore(state => state.setCanvas);

  const screenToCanvas = useCallback((clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const { panX, panY, zoom } = useCanvasStore.getState();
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
    if (active) {
      el.classList.add('canvas-interacting');
    } else {
      el.classList.remove('canvas-interacting');
    }
  }, [canvasRef]);

  // Shared cleanup for all pan-end paths
  const stopPanning = useCallback(() => {
    if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    isPanningRef.current = false;
    panStartRef.current = null;
    updateCursor();
    setInteracting(false);
  }, [updateCursor, setInteracting]);

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && isSpacePanningRef.current)) {
      e.preventDefault();
      isPanningRef.current = true;
      updateCursor();
      setInteracting(true);
      const { panX, panY } = useCanvasStore.getState();
      panStartRef.current = { x: e.clientX, y: e.clientY, panX, panY };
      return true;
    }
    return false;
  }, [updateCursor, setInteracting]);

  // Native mousemove listener — avoids React synthetic event overhead
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const onMouseMove = (e: MouseEvent) => {
      if (!isPanningRef.current || !panStartRef.current) return;

      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (!panStartRef.current) return;
        const dx = clientX - panStartRef.current.x;
        const dy = clientY - panStartRef.current.y;
        const zoom = useCanvasStore.getState().zoom;
        setCanvas({
          panX: panStartRef.current.panX + dx / zoom,
          panY: panStartRef.current.panY + dy / zoom,
        });
      });
    };

    el.addEventListener('mousemove', onMouseMove);
    return () => el.removeEventListener('mousemove', onMouseMove);
  }, [canvasRef, setCanvas]);

  const handleCanvasMouseUp = useCallback(() => stopPanning(), [stopPanning]);
  const handleMouseLeave = useCallback(() => stopPanning(), [stopPanning]);

  const startTouchGesture = useCallback(() => {
    const points = Array.from(touchPointsRef.current.values());
    const { panX, panY, zoom } = useCanvasStore.getState();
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
      const { zoom } = useCanvasStore.getState();
      setCanvas({
        panX: gesture.panX + (points[0].x - gesture.startX) / zoom,
        panY: gesture.panY + (points[0].y - gesture.startY) / zoom,
      });
    } else if (gesture.type === 'pinch' && points.length >= 2) {
      const [first, second] = points;
      const midpointX = (first.x + second.x) / 2;
      const midpointY = (first.y + second.y) / 2;
      const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, gesture.zoom * distance / Math.max(1, gesture.distance)));
      setCanvas({
        zoom,
        panX: midpointX / zoom - gesture.worldX,
        panY: midpointY / zoom - gesture.worldY,
      });
    }
  }, [setCanvas]);

  const handleCanvasPointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (!touchPointsRef.current.delete(event.pointerId)) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (touchPointsRef.current.size === 0) {
      touchGestureRef.current = null;
      setInteracting(false);
    } else {
      startTouchGesture();
    }
  }, [setInteracting, startTouchGesture]);

  // RAF-throttled wheel handler with separate zoom/pan accumulators
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const pending = wheelDeltaRef.current;

      if (e.ctrlKey || e.metaKey) {
        // Zoom — accumulate separately, keep latest cursor position
        pending.zoomDeltaY += e.deltaY;
        pending.zoomClientX = e.clientX;
        pending.zoomClientY = e.clientY;
      } else {
        // Pan — accumulate separately
        pending.panDeltaX += e.deltaX;
        pending.panDeltaY += e.deltaY;
      }

      if (wheelRafRef.current !== null) return;
      wheelRafRef.current = requestAnimationFrame(() => {
        wheelRafRef.current = null;
        const p = wheelDeltaRef.current;
        const hasZoom = p.zoomDeltaY !== 0;
        const hasPan = p.panDeltaX !== 0 || p.panDeltaY !== 0;

        if (!hasZoom && !hasPan) return;

        const { zoom, panX, panY, setCanvas: applyCanvas } = useCanvasStore.getState();
        let newZoom = zoom;
        let newPanX = panX;
        let newPanY = panY;

        // Apply zoom if accumulated (cap to prevent spike after GC pause)
        if (hasZoom) {
          const rect = el.getBoundingClientRect();
          const cursorX = p.zoomClientX - rect.left;
          const cursorY = p.zoomClientY - rect.top;
          const clampedDeltaY = Math.max(-300, Math.min(300, p.zoomDeltaY));
          const delta = clampedDeltaY > 0 ? -0.08 : 0.08;
          newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom + delta));
          const pan = zoomAnchoredPan(cursorX, cursorY, zoom, newZoom, panX, panY);
          newPanX = pan.panX;
          newPanY = pan.panY;
        }

        // Apply pan if accumulated (on top of zoom-adjusted pan)
        if (hasPan) {
          newPanX -= p.panDeltaX / newZoom;
          newPanY -= p.panDeltaY / newZoom;
        }

        applyCanvas({ zoom: newZoom, panX: newPanX, panY: newPanY });

        // Reset all accumulators
        p.panDeltaX = 0;
        p.panDeltaY = 0;
        p.zoomDeltaY = 0;
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [canvasRef]);

  // Space-bar pan
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      const editing = target instanceof HTMLElement && target.isContentEditable;
      if (e.code === 'Space' && !e.repeat && !(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || editing)) {
        e.preventDefault();
        isSpacePanningRef.current = true;
        updateCursor();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpacePanningRef.current = false;
        stopPanning();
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
