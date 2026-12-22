import { describe, expect, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import {
  CARD_MAX_SIZE,
  CARD_MIN_SIZE,
  RESIZE_HANDLES,
  resizeRect,
  scaleRects,
  unionRect,
  type Rect,
} from "../lib/canvas-geometry";

const start: Rect = { x: 100, y: 200, width: 240, height: 160 };
const right = (r: Rect) => r.x + r.width;
const bottom = (r: Rect) => r.y + r.height;

describe("resizeRect", () => {
  test("each handle moves only its own edges", () => {
    expect(resizeRect(start, "e", { x: 30, y: 99 })).toEqual({ ...start, width: 270 });
    expect(resizeRect(start, "s", { x: 99, y: 30 })).toEqual({ ...start, height: 190 });
    expect(resizeRect(start, "w", { x: -30, y: 99 })).toEqual({ ...start, x: 70, width: 270 });
    expect(resizeRect(start, "n", { x: 99, y: -30 })).toEqual({ ...start, y: 170, height: 190 });
  });

  test("dragging a left or top edge past the minimum does not push the card away", () => {
    const small = resizeRect(start, "nw", { x: 9999, y: 9999 });
    expect(small.width).toBe(CARD_MIN_SIZE);
    expect(small.height).toBe(CARD_MIN_SIZE);
    expect([right(small), bottom(small)]).toEqual([right(start), bottom(start)]);
  });

  test("a card already below the minimum does not jump when touched", () => {
    const tiny = { x: 0, y: 0, width: 60, height: 60 };
    expect(resizeRect(tiny, "se", { x: 0, y: 0 })).toEqual(tiny);
  });

  test("a locked corner keeps the proportions; from-center keeps the middle", () => {
    const locked = resizeRect(start, "se", { x: 120, y: 0 }, { aspect: true });
    expect(locked).toEqual({ x: 100, y: 200, width: 360, height: 240 });
    const centered = resizeRect(start, "e", { x: 20, y: 0 }, { center: true });
    expect(centered).toEqual({ ...start, x: 80, width: 280 });
  });

  propTest(
    "the opposite edge stays put and sizes stay in bounds",
    { seed: 20261222, maxRuns: 300 },
    property(
      gen.int(0, RESIZE_HANDLES.length - 1),
      gen.int(-4000, 4000),
      gen.int(-4000, 4000),
      gen.int(0, 1),
      (index, x, y, lock) => {
        const handle = RESIZE_HANDLES[index];
        const next = resizeRect(start, handle, { x, y }, { aspect: lock === 1 });
        for (const size of [next.width, next.height]) {
          expect(size, "above minimum").toBeGreaterThanOrEqual(CARD_MIN_SIZE);
          expect(size, "below maximum").toBeLessThanOrEqual(CARD_MAX_SIZE);
        }
        if (handle.includes("w")) expect(right(next), "right edge").toBe(right(start));
        else if (handle.includes("e")) expect(next.x, "left edge").toBe(start.x);
        if (handle.includes("n")) expect(bottom(next), "bottom edge").toBe(bottom(start));
        else if (handle.includes("s")) expect(next.y, "top edge").toBe(start.y);
        if (lock && handle.length === 2)
          expect(Math.abs(next.width / next.height - 1.5), "ratio").toBeLessThan(0.02);
      },
    ),
  );
});

describe("scaleRects", () => {
  const rects = [
    { x: 0, y: 0, width: 200, height: 200 },
    { x: 300, y: 100, width: 400, height: 200 },
  ];
  test("scales sizes and gaps together from the fixed corner", () => {
    expect(scaleRects(rects, "se", 2)).toEqual([
      { x: 0, y: 0, width: 400, height: 400 },
      { x: 600, y: 200, width: 800, height: 400 },
    ]);
    const box = unionRect(rects)!;
    const out = unionRect(scaleRects(rects, "nw", 1.5))!;
    expect([right(out), bottom(out)]).toEqual([right(box), bottom(box)]);
  });
  test("stops when the smallest or largest card reaches its limit", () => {
    const shrunk = scaleRects(rects, "se", 0.01);
    expect(Math.min(...shrunk.map((r) => r.width))).toBe(CARD_MIN_SIZE);
    const grown = scaleRects(rects, "se", 1000);
    expect(Math.max(...grown.map((r) => r.width))).toBe(CARD_MAX_SIZE);
  });
  test("an empty selection has no bounds", () => {
    expect(unionRect([])).toBeNull();
  });
});
