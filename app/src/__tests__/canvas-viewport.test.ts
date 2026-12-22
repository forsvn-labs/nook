import { describe, expect, test } from "bun:test";
import {
  clampZoom,
  fitNotesToViewport,
  gridScale,
  noteJitterDegrees,
  viewportCenterNotePosition,
  wheelZoomPixels,
  zoomByWheelPixels,
} from "../lib/canvas-viewport";
import { DEFAULT_CANVAS, MAX_ZOOM, MIN_ZOOM } from "../lib/constants";

describe("canvas viewport geometry", () => {
  test("fit returns the default viewport when there are no notes", () => {
    expect(fitNotesToViewport([], 1200, 800)).toEqual(DEFAULT_CANVAS);
  });

  test("fit centers content and keeps it within the viewport padding", () => {
    const fitted = fitNotesToViewport(
      [
        { x: 100, y: 200, width: 240, height: 240 },
        { x: 700, y: 500, width: 240, height: 240 },
      ],
      1000,
      700,
      50,
    );

    expect(fitted.zoom).toBeGreaterThanOrEqual(MIN_ZOOM);
    expect(fitted.zoom).toBeLessThanOrEqual(MAX_ZOOM);
    expect(fitted.panX).toBeCloseTo(500 / fitted.zoom - 520);
    expect(fitted.panY).toBeCloseTo(350 / fitted.zoom - 470);
  });

  test("viewport center position accounts for zoom and pan", () => {
    expect(
      viewportCenterNotePosition(800, 600, { zoom: 2, panX: 40, panY: -20 }, 240, 240),
    ).toEqual({ x: 40, y: 50 });
  });

  test("zoom is clamped to the supported range", () => {
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
  });

  test("wheel zoom is continuous and stays in range", () => {
    expect(zoomByWheelPixels(1, 8)).toBeLessThan(1);
    expect(zoomByWheelPixels(1, -8)).toBeGreaterThan(1);
    expect(zoomByWheelPixels(zoomByWheelPixels(1, 8), -8)).toBeCloseTo(1);
    expect(zoomByWheelPixels(MIN_ZOOM, 800)).toBe(MIN_ZOOM);
    expect(zoomByWheelPixels(MAX_ZOOM, -800)).toBe(MAX_ZOOM);
  });

  test("one mouse notch is a small step; a pinch keeps its exact size", () => {
    expect(wheelZoomPixels(120)).toBe(16);
    expect(wheelZoomPixels(-3, 1)).toBe(-16);
    expect(wheelZoomPixels(2.5)).toBe(2.5);
  });

  test("note jitter is stable and stays within one degree", () => {
    const first = noteJitterDegrees("note-alpha");
    expect(noteJitterDegrees("note-alpha")).toBe(first);
    expect(first).toBeGreaterThanOrEqual(-1);
    expect(first).toBeLessThanOrEqual(1);
  });
});

test("grid dots keep an even density and stay on the same world points", () => {
  expect(gridScale(1)).toBe(1);
  for (let zoom = 0.1; zoom <= 4; zoom *= 1.03) {
    const scale = gridScale(zoom);
    expect(scale).toBeGreaterThan(0.7);
    expect(scale).toBeLessThan(1.42);
    // The step between dots is a power of two in world units.
    const steps = Math.log2(scale / zoom);
    expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9);
  }
});
