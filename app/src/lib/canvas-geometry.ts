/**
 * Pure canvas geometry: card placement, hit tests, drag deltas, edge
 * auto-pan, and resize math. No DOM access, so every rule is unit-tested.
 *
 * World coordinates follow the canvas transform
 * `scale(zoom) translate(panX, panY)`, so for a point relative to the
 * canvas element: world = screen / zoom - pan.
 */
import { DEFAULT_NOTE_HEIGHT, DEFAULT_NOTE_WIDTH } from "./constants";
import type { CanvasViewport } from "./canvas-viewport";

export interface Point {
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}
export interface Rect extends Point, Size {}
/** Screen pixels to pan in one animation frame. */
export interface PanStep {
  dx: number;
  dy: number;
}
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export const CARD_MIN_SIZE = 96;
export const CARD_MAX_SIZE = 2000;
/** Gap kept between a newly placed card and its neighbours. */
export const PLACEMENT_GAP = 24;

export function cardSize(card: { width: number; height: number }): Size {
  return {
    width: card.width > 0 ? card.width : DEFAULT_NOTE_WIDTH,
    height: card.height > 0 ? card.height : DEFAULT_NOTE_HEIGHT,
  };
}

export function cardRect(card: { x: number; y: number; width: number; height: number }): Rect {
  return { x: card.x, y: card.y, ...cardSize(card) };
}

export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function inflate(rect: Rect, by: number): Rect {
  return {
    x: rect.x - by,
    y: rect.y - by,
    width: rect.width + by * 2,
    height: rect.height + by * 2,
  };
}

function isFree(candidate: Rect, occupied: Rect[]): boolean {
  const padded = inflate(candidate, PLACEMENT_GAP / 2);
  for (const rect of occupied) {
    if (overlapArea(padded, inflate(rect, PLACEMENT_GAP / 2)) > 0) return false;
  }
  return true;
}

const PLACEMENT_RINGS = 40;

/** Each occupied rectangle blocks a rectangle of candidate grid points. */
function blockedSpots(desired: Rect, occupied: Rect[], step: number, rings: number) {
  const reach = Math.abs(step) * rings;
  // At extreme coordinates, rounding can make the padded span discontinuous.
  if (Math.max(Math.abs(desired.x), Math.abs(desired.y)) + reach > Number.MAX_SAFE_INTEGER)
    return null;
  const side = 2 * rings + 1;
  const blocked = new Uint8Array(side * side);

  // Keep the same arithmetic as inflate and overlapArea at fractional edges.
  function span(origin: number, size: number, start: number, length: number) {
    const left = origin - reach - PLACEMENT_GAP / 2;
    const right = origin + reach - PLACEMENT_GAP / 2 + (size + PLACEMENT_GAP);
    if (left >= start + length || right <= start) return null;

    let first = -1;
    let end = 0;
    for (let k = 0; k < side; k += 1) {
      const low = origin + (k - rings) * step - PLACEMENT_GAP / 2;
      const high = low + (size + PLACEMENT_GAP);
      if (Math.min(high, start + length) > Math.max(low, start)) {
        if (first < 0) first = k;
        end = k + 1;
      } else if (first >= 0) break;
    }
    return first < 0 ? null : { first, end };
  }

  for (const rect of occupied) {
    const padded = inflate(rect, PLACEMENT_GAP / 2);
    const xs = span(desired.x, desired.width, padded.x, padded.width);
    if (!xs) continue;
    const ys = span(desired.y, desired.height, padded.y, padded.height);
    if (!ys) continue;
    for (let y = ys.first; y < ys.end; y += 1) {
      blocked.fill(1, y * side + xs.first, y * side + xs.end);
    }
  }
  return (i: number, j: number) => blocked[(j + rings) * side + i + rings];
}

/**
 * Find the free top-left position closest to `desired`. Searches square rings
 * around the desired spot and returns the nearest free candidate. Falls back to
 * the desired spot when the neighbourhood is full, so a paste never fails.
 */
export function findOpenSpot(
  desired: Rect,
  occupied: Rect[],
  step = 24,
  maxRings = PLACEMENT_RINGS,
): Point {
  if (isFree(desired, occupied)) return { x: desired.x, y: desired.y };
  // Bound the grid to 81 × 81 bytes. Larger custom searches keep the direct check.
  const blocked =
    maxRings > 0 && maxRings <= PLACEMENT_RINGS
      ? blockedSpots(desired, occupied, step, Math.floor(maxRings))
      : null;
  for (let ring = 1; ring <= maxRings; ring += 1) {
    let best: Point | null = null;
    let bestDistance = Infinity;
    for (let i = -ring; i <= ring; i += 1) {
      // Only the outer columns visit more than the top and bottom edges.
      const stride = Math.abs(i) === ring ? 1 : 2 * ring;
      for (let j = -ring; j <= ring; j += stride) {
        if (blocked?.(i, j)) continue;
        // Prefer right and down a little, which reads as "next to" the anchor.
        const distance = Math.hypot(i, j) - (i > 0 ? 0.01 : 0) - (j > 0 ? 0.005 : 0);
        if (distance >= bestDistance) continue;
        const x = desired.x + i * step;
        const y = desired.y + j * step;
        if (!blocked && !isFree({ ...desired, x, y }, occupied)) continue;
        best = { x, y };
        bestDistance = distance;
      }
    }
    if (best) return best;
  }
  return { x: desired.x, y: desired.y };
}

/** Place cards around a world-space anchor; the first card centers on it. */
export function placeCards(sizes: Size[], anchor: Point, occupied: Rect[]): Point[] {
  const taken = occupied.slice();
  return sizes.map((size) => {
    const desired = {
      x: Math.round(anchor.x - size.width / 2),
      y: Math.round(anchor.y - size.height / 2),
      ...size,
    };
    const point = findOpenSpot(desired, taken);
    taken.push({ ...point, ...size });
    return point;
  });
}

export function cardsInBounds(
  cards: { _id: string; x: number; y: number; width: number; height: number }[],
  bounds: Bounds,
): string[] {
  const hits: string[] = [];
  for (const card of cards) {
    const { width, height } = cardSize(card);
    if (
      card.x < bounds.maxX &&
      card.x + width > bounds.minX &&
      card.y < bounds.maxY &&
      card.y + height > bounds.minY
    ) {
      hits.push(card._id);
    }
  }
  return hits;
}

/**
 * World-space movement between two pointer samples, each paired with the
 * viewport at that moment. Keeps a dragged card under the pointer when the
 * view pans or zooms mid-drag. Client points are relative to the canvas.
 */
export function worldDeltaBetween(
  startClient: Point,
  startViewport: CanvasViewport,
  client: Point,
  viewport: CanvasViewport,
): Point {
  const startWorldX = startClient.x / startViewport.zoom - startViewport.panX;
  const startWorldY = startClient.y / startViewport.zoom - startViewport.panY;
  const worldX = client.x / viewport.zoom - viewport.panX;
  const worldY = client.y / viewport.zoom - viewport.panY;
  return { x: worldX - startWorldX, y: worldY - startWorldY };
}

/**
 * Screen pixels to pan per frame while a drag holds the pointer near an edge.
 * Positive dx reveals content on the left (pan increases).
 */
export function edgePanStep(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; right: number; bottom: number },
  edge = 56,
  maxSpeed = 16,
): PanStep {
  const speed = (distance: number) => {
    if (distance >= edge) return 0;
    const t = 1 - Math.max(0, distance) / edge;
    return Math.round(maxSpeed * t * t * 100) / 100;
  };
  const dx = speed(clientX - rect.left) - speed(rect.right - clientX);
  const dy = speed(clientY - rect.top) - speed(rect.bottom - clientY);
  return { dx: dx === 0 ? 0 : dx, dy: dy === 0 ? 0 : dy };
}

export function clampCardSize(value: number): number {
  return Math.round(Math.min(CARD_MAX_SIZE, Math.max(CARD_MIN_SIZE, value)));
}

export const RESIZE_HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
export type ResizeHandleId = (typeof RESIZE_HANDLES)[number];
export type ResizeCorner = "nw" | "ne" | "se" | "sw";

export interface ResizeOptions {
  /** Keep width / height. Corners only; an edge always moves one side. */
  aspect?: boolean;
  /** Grow both ways from the middle. */
  center?: boolean;
  min?: Size;
  max?: number;
}

/**
 * New card rectangle after a world-space drag of one handle. The edge or
 * corner opposite the handle stays put, including at the size limits.
 */
export function resizeRect(
  start: Rect,
  handle: ResizeHandleId,
  delta: Point,
  options: ResizeOptions = {},
): Rect {
  const max = options.max ?? CARD_MAX_SIZE;
  // A card saved below the minimum keeps its size until someone enlarges it.
  const minWidth = Math.min(options.min?.width ?? CARD_MIN_SIZE, start.width);
  const minHeight = Math.min(options.min?.height ?? CARD_MIN_SIZE, start.height);
  const maxWidth = Math.max(max, start.width);
  const maxHeight = Math.max(max, start.height);
  const signX = handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0;
  const signY = handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0;
  const reach = options.center ? 2 : 1;
  let width = start.width + signX * delta.x * reach;
  let height = start.height + signY * delta.y * reach;
  if (options.aspect && signX !== 0 && signY !== 0) {
    // Follow whichever axis the pointer moved further, then clamp both together.
    const scale = clamp(
      Math.max(width / start.width, height / start.height),
      Math.max(minWidth / start.width, minHeight / start.height),
      Math.min(maxWidth / start.width, maxHeight / start.height),
    );
    width = start.width * scale;
    height = start.height * scale;
  }
  width = signX === 0 ? start.width : Math.round(clamp(width, minWidth, maxWidth));
  height = signY === 0 ? start.height : Math.round(clamp(height, minHeight, maxHeight));
  const anchor = (sign: number, position: number, before: number, after: number) => {
    if (sign === 0 || before === after) return position;
    if (options.center) return position + (before - after) / 2;
    return sign < 0 ? position + before - after : position;
  };
  return {
    x: anchor(signX, start.x, start.width, width),
    y: anchor(signY, start.y, start.height, height),
    width,
    height,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function unionRect(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  return {
    x,
    y,
    width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x,
    height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y,
  };
}

/** Scale several cards as one picture. The corner opposite the handle stays put. */
export function scaleRects(rects: Rect[], corner: ResizeCorner, scale: number): Rect[] {
  const box = unionRect(rects);
  if (!box) return [];
  const sides = rects.flatMap((rect) => [rect.width, rect.height]);
  const smallest = Math.min(...sides);
  const largest = Math.max(...sides);
  const factor = clamp(
    scale,
    Math.min(1, CARD_MIN_SIZE / smallest),
    Math.max(1, CARD_MAX_SIZE / largest),
  );
  const originX = corner.includes("w") ? box.x + box.width : box.x;
  const originY = corner.includes("n") ? box.y + box.height : box.y;
  return rects.map((rect) => ({
    x: originX + (rect.x - originX) * factor,
    y: originY + (rect.y - originY) * factor,
    width: rect.width * factor,
    height: rect.height * factor,
  }));
}
