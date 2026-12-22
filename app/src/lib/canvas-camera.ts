import { getLiveViewport, useCanvasStore, type CanvasViewport } from "./canvas-store";
import { clampZoom } from "./canvas-viewport";
import { zoomAnchoredPan } from "./utils";

const CAMERA_MS = 220;
let flight: { target: CanvasViewport; written: CanvasViewport; frame: number } | null = null;

/** Where the view is going, or where it is. Repeated zoom keys add up from here. */
export function cameraTarget(): CanvasViewport {
  return flight && flight.written === getLiveViewport() ? flight.target : getLiveViewport();
}

/** The view on the straight zoom path between two viewports, at eased time 0 to 1. */
export function viewportBetween(
  from: CanvasViewport,
  to: CanvasViewport,
  t: number,
): CanvasViewport {
  if (t >= 1) return to;
  const zoom = from.zoom * (to.zoom / from.zoom) ** t;
  // Pan is linear in 1 / zoom, so the anchor of an anchored zoom never drifts.
  const span = 1 / to.zoom - 1 / from.zoom;
  const p = Math.abs(span) < 1e-9 ? t : (1 / zoom - 1 / from.zoom) / span;
  return {
    zoom,
    panX: from.panX + (to.panX - from.panX) * p,
    panY: from.panY + (to.panY - from.panY) * p,
  };
}

/** Move the view smoothly. Any other view change, such as a wheel, takes over. */
export function moveCamera(target: Partial<CanvasViewport>) {
  if (flight) cancelAnimationFrame(flight.frame);
  flight = null;
  const from = getLiveViewport();
  const to = { ...from, ...target };
  to.zoom = clampZoom(to.zoom);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    useCanvasStore.getState().setCanvas(to);
    return;
  }
  const startedAt = performance.now();
  const current = { target: to, written: from, frame: 0 };
  const tick = (now: number) => {
    if (flight !== current) return;
    if (getLiveViewport() !== current.written) {
      flight = null;
      return;
    }
    const t = Math.min(1, Math.max(0, (now - startedAt) / CAMERA_MS));
    useCanvasStore.getState().setCanvasLive(viewportBetween(from, to, 1 - (1 - t) ** 3));
    current.written = getLiveViewport();
    if (t < 1) current.frame = requestAnimationFrame(tick);
    else {
      flight = null;
      useCanvasStore.getState().commitCanvas();
    }
  };
  flight = current;
  current.frame = requestAnimationFrame(tick);
}

/** The viewport after a zoom that keeps one canvas-relative point still. */
export function zoomAround(zoom: number, x: number, y: number, from = cameraTarget()) {
  const next = clampZoom(zoom);
  return { zoom: next, ...zoomAnchoredPan(x, y, from.zoom, next, from.panX, from.panY) };
}
