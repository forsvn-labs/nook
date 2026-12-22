import { DEFAULT_CANVAS, MAX_ZOOM, MIN_ZOOM } from "./constants";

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

/**
 * Pixels of zoom intent in one wheel event. A trackpad pinch sends many small
 * deltas; a mouse notch sends one large delta. The cap keeps a notch near 17%
 * while a pinch still follows the fingers.
 */
export function wheelZoomPixels(deltaY: number, deltaMode = 0): number {
  const pixels = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 800 : deltaY;
  return Math.max(-16, Math.min(16, pixels));
}

/** Continuous zoom from accumulated wheel or pinch pixels. */
export function zoomByWheelPixels(zoom: number, pixels: number): number {
  return clampZoom(zoom * Math.exp(-pixels * 0.01));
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
  const zoom = clampZoom(
    Math.min(maxZoom, usableWidth / contentWidth, usableHeight / contentHeight),
  );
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

function noteHash(noteId: string): number {
  let hash = 0;
  for (let index = 0; index < noteId.length; index += 1) {
    hash = (hash * 31 + noteId.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function noteJitterDegrees(noteId: string): number {
  return ((noteHash(noteId) % 21) - 10) / 10;
}

/** Stable look for a card, so two notes in one theme do not have to be twins. */
export const CARD_VARIANTS = 4;
export function noteVariant(noteId: string): number {
  // Use high bits: the jitter already uses the low ones.
  return (Math.imul(noteHash(noteId), 0x9e3779b1) >>> 16) % CARD_VARIANTS;
}

/** Dot spacing for a zoom. It halves or doubles so the dots never crowd or thin out. */
export function gridScale(zoom: number): number {
  return zoom * 2 ** -Math.round(Math.log2(zoom));
}
