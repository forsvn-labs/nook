import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  cardsInBounds,
  edgePanStep,
  findOpenSpot,
  overlapArea,
  placeCards,
  worldDeltaBetween,
  type Rect,
} from "../lib/canvas-geometry";
import { fitNotesToViewport } from "../lib/canvas-viewport";
import { itemsFromDataTransfer, type ClipboardTransfer } from "../lib/ingest/clipboard";

function anyOverlap(rects: Rect[]): boolean {
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      if (overlapArea(rects[i], rects[j]) > 0) return true;
    }
  }
  return false;
}

describe("paste placement", () => {
  test("a full search reads each occupied card a bounded number of times", () => {
    let reads = 0;
    const blocker = {
      get x() {
        reads += 1;
        return -960;
      },
      y: -960,
      width: 1920,
      height: 1920,
    };
    const desired = { x: 0, y: 0, width: 240, height: 240 };
    expect(findOpenSpot(desired, [blocker])).toEqual({ x: 0, y: 0 });
    expect(reads).toBeLessThanOrEqual(4);
  });

  test("a crowded paste keeps the gap, tie order and fallback on card 50", () => {
    const sizes = Array.from({ length: 50 }, () => ({ width: 240, height: 240 }));
    const points = placeCards(sizes, { x: 120, y: 120 }, []);
    expect(points.slice(0, 5)).toEqual([
      { x: 0, y: 0 },
      { x: 264, y: 0 },
      { x: 0, y: 264 },
      { x: -264, y: 0 },
      { x: 0, y: -264 },
    ]);
    // Equal scores keep the first point visited on the ring.
    expect(points.slice(13, 15)).toEqual([
      { x: 264, y: 528 },
      { x: 528, y: 264 },
    ]);
    expect(new Set(points.map(({ x, y }) => `${x},${y}`)).size).toBe(49);
    expect(points[49]).toEqual(points[0]);
  });

  test("a fractional step allows the exact gap and rejects a smaller one", () => {
    const card = { x: 0.25, y: 0.25, width: 96.5, height: 96.5 };
    const place = (x: number) => findOpenSpot(card, [card, { ...card, x }], 120.5, 1);
    expect(place(241.25)).toEqual({ x: 120.75, y: 0.25 });
    expect(place(241.249)).toEqual({ x: 0.25, y: 120.75 });
  });

  test("extreme coordinates preserve the original rounded edges", () => {
    const x = 2 ** 58;
    const card = { x: x + 64, y: 0, width: 8, height: 240 };
    const blocker = { x: x - 2048, y: -600, width: 4096, height: 1200 };
    expect(findOpenSpot(card, [blocker])).toEqual({ x: x + 128, y: 0 });
  });

  test("an empty board centers the card on the requested point", () => {
    expect(placeCards([{ width: 240, height: 200 }], { x: 500, y: 400 }, [])).toEqual([
      { x: 380, y: 300 },
    ]);
  });

  test("repeated pastes at the same point do not stack on existing cards", () => {
    const occupied: Rect[] = [];
    const center = { x: 600, y: 400 };
    for (const size of [
      { width: 240, height: 240 },
      { width: 320, height: 220 },
      { width: 300, height: 240 },
      { width: 320, height: 200 },
    ]) {
      const [point] = placeCards([size], center, occupied);
      occupied.push({ ...point, ...size });
    }
    expect(anyOverlap(occupied)).toBe(false);
  });

  test("a multi-item paste places every card without overlap and near the anchor", () => {
    const sizes = Array.from({ length: 6 }, () => ({ width: 240, height: 240 }));
    const points = placeCards(sizes, { x: 0, y: 0 }, [
      { x: -120, y: -120, width: 240, height: 240 },
    ]);
    const rects = points.map((point, index) => ({ ...point, ...sizes[index] }));
    expect(anyOverlap([{ x: -120, y: -120, width: 240, height: 240 }, ...rects])).toBe(false);
    for (const rect of rects) {
      expect(Math.hypot(rect.x + 120, rect.y + 120)).toBeLessThan(900);
    }
  });
});

describe("marquee hit test", () => {
  test("uses each card’s real size instead of the default size", () => {
    const cards = [
      { _id: "small", x: 0, y: 0, width: 160, height: 160 },
      { _id: "unsized", x: 1000, y: 0, width: 0, height: 0 },
    ];
    // The marquee starts 40px to the right of the small card.
    expect(cardsInBounds(cards, { minX: 200, minY: 0, maxX: 260, maxY: 100 })).toEqual([]);
    // Unsized legacy cards still use the 240px default.
    expect(cardsInBounds(cards, { minX: 1200, minY: 0, maxX: 1230, maxY: 30 })).toEqual([
      "unsized",
    ]);
  });
});

describe("drag delta", () => {
  test("stays under the pointer when the view pans during a drag", () => {
    const start = { panX: 0, panY: 0, zoom: 1 };
    const panned = { panX: -300, panY: 0, zoom: 1 };
    // The pointer did not move, but the board scrolled 300px left.
    expect(worldDeltaBetween({ x: 100, y: 100 }, start, { x: 100, y: 100 }, panned)).toEqual({
      x: 300,
      y: 0,
    });
  });

  test("accounts for a zoom change during a drag", () => {
    const delta = worldDeltaBetween(
      { x: 200, y: 200 },
      { panX: 0, panY: 0, zoom: 1 },
      { x: 200, y: 200 },
      { panX: 0, panY: 0, zoom: 2 },
    );
    expect(delta).toEqual({ x: -100, y: -100 });
  });
});

describe("edge auto-pan", () => {
  const rect = { left: 0, top: 0, right: 1000, bottom: 800 };
  test("is still in the middle of the canvas", () => {
    expect(edgePanStep(500, 400, rect)).toEqual({ dx: 0, dy: 0 });
  });
  test("moves the view toward the edge the pointer is near", () => {
    const left = edgePanStep(4, 400, rect);
    expect(left.dx).toBeGreaterThan(0);
    const bottom = edgePanStep(500, 796, rect);
    expect(bottom.dy).toBeLessThan(0);
  });
});

describe("fit to screen", () => {
  test("does not magnify a single small card beyond 100%", () => {
    expect(fitNotesToViewport([{ x: 0, y: 0, width: 240, height: 240 }], 1400, 900).zoom).toBe(1);
  });
});

describe("clipboard snapshot", () => {
  test("reads every custom clipboard type before the event data expires", async () => {
    let alive = true;
    const store = {
      "application/x-one": "first payload",
      "application/x-two": "second payload",
    };
    const transfer: ClipboardTransfer = {
      files: [],
      items: [],
      types: Object.keys(store),
      getData: (type) =>
        alive && (type === "application/x-one" || type === "application/x-two") ? store[type] : "",
    };
    const pending = itemsFromDataTransfer(transfer, "paste");
    alive = false; // The browser clears clipboardData when the event handler returns.
    const items = await pending;
    expect(items).toHaveLength(2);
  });
});

describe("brand typography classes", () => {
  test("font-family utilities use the family-name hint so Tailwind does not emit font-weight", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(entry) && /font-\[var\(--font-/.test(readFileSync(path, "utf8")))
          offenders.push(path);
      }
    };
    walk(join(import.meta.dir, "..", "components"));
    walk(join(import.meta.dir, ".."));
    expect(offenders.filter((path) => !path.includes("__tests__"))).toEqual([]);
  });
});
