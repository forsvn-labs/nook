import { DEFAULT_CANVAS, MAX_ZOOM, MIN_ZOOM } from './constants';

export interface CanvasViewport {
  panX: number;
  panY: number;
  zoom: number;
}

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface ViewportNote {
  x: number;
  y: number;
  width: number;
  height: number;
}

const DEFAULT_FIT_PADDING = 72;

export function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}

/** Continuous, cursor-anchored zoom from a wheel/trackpad delta. */
export function zoomByWheelDelta(zoom: number, deltaY: number, deltaMode = 0): number {
  const pixels = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 800 : deltaY;
  const clamped = Math.max(-240, Math.min(240, pixels));
  return clampZoom(zoom * Math.exp(-clamped * 0.0016));
}

export function fitNotesToViewport(
  notes: ViewportNote[],
  viewportWidth: number,
  viewportHeight: number,
  padding = DEFAULT_FIT_PADDING,
  maxZoom = 1,
): CanvasViewport {
  if (notes.length === 0 || viewportWidth <= 0 || viewportHeight <= 0) {
    return { ...DEFAULT_CANVAS };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const note of notes) {
    minX = Math.min(minX, note.x);
    minY = Math.min(minY, note.y);
    maxX = Math.max(maxX, note.x + note.width);
    maxY = Math.max(maxY, note.y + note.height);
  }

  const contentWidth = Math.max(1, maxX - minX);
  const contentHeight = Math.max(1, maxY - minY);
  const usableWidth = Math.max(1, viewportWidth - padding * 2);
  const usableHeight = Math.max(1, viewportHeight - padding * 2);
  // Fit never magnifies past maxZoom: one small card should not fill the screen.
  const zoom = clampZoom(Math.min(maxZoom, usableWidth / contentWidth, usableHeight / contentHeight));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    zoom,
    panX: viewportWidth / 2 / zoom - centerX,
    panY: viewportHeight / 2 / zoom - centerY,
  };
}

export function viewportCenterNotePosition(
  viewportWidth: number,
  viewportHeight: number,
  viewport: CanvasViewport,
  noteWidth: number,
  noteHeight: number,
): CanvasPoint {
  return {
    x: viewportWidth / 2 / viewport.zoom - viewport.panX - noteWidth / 2,
    y: viewportHeight / 2 / viewport.zoom - viewport.panY - noteHeight / 2,
  };
}

export function noteJitterDegrees(noteId: string): number {
  let hash = 0;
  for (let index = 0; index < noteId.length; index += 1) {
    hash = (hash * 31 + noteId.charCodeAt(index)) >>> 0;
  }
  return ((hash % 21) - 10) / 10;
}
