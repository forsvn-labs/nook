import { afterEach, expect, test } from "bun:test";
import { landCard } from "../components/canvas/land-card";

// SAFETY: happy-dom has no CSSAnimation; this test only needs instanceof to work.
const Animation = (globalThis.CSSAnimation ??= class {} as typeof CSSAnimation);
const hadWindow = "window" in globalThis;
afterEach(() => {
  if (!hadWindow) Reflect.deleteProperty(globalThis, "window");
});
const motionAllowed = () =>
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { matchMedia: () => ({ matches: false }) },
  });

function layerWith(animations: () => object[]) {
  const document = new DOMParser().parseFromString("<div><div></div></div>", "text/html");
  const shell = document.body.firstElementChild!;
  const layer = shell.firstElementChild!;
  let reads = 0;
  layer.getAnimations = () => {
    reads += 1;
    // SAFETY: landCard only reads instanceof and finished from each entry.
    return reads > 50 ? [] : (animations() as Animation[]);
  };
  return { shell, layer, reads: () => reads };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const settled = (finished: Promise<unknown>) =>
  Object.assign(Object.create(Animation.prototype), { finished });

test("a landing that stays cancelled clears once instead of re-reading forever", async () => {
  motionAllowed();
  // WebKit can keep reporting the cancelled animation; its finished promise rejects every time.
  const cancelled = settled(Promise.reject(new DOMException("cancel", "AbortError")));
  cancelled.finished.catch(() => {});
  Object.defineProperty(cancelled, "finished", {
    get: () => Promise.reject(new DOMException("cancel", "AbortError")),
  });
  const { shell, layer, reads } = layerWith(() => [cancelled]);
  landCard(shell);
  await flush();
  expect(reads()).toBeLessThanOrEqual(2);
  expect(layer.classList.contains("note-pop-in")).toBe(false);
});

test("a replacement landing after a reorder still runs to its end", async () => {
  motionAllowed();
  let finish!: () => void;
  const first = settled(Promise.reject(new DOMException("cancel", "AbortError")));
  const replacement = settled(new Promise<void>((resolve) => (finish = resolve)));
  let current: object = first;
  const { shell, layer } = layerWith(() => [current]);
  landCard(shell);
  current = replacement;
  await flush();
  expect(layer.classList.contains("note-pop-in")).toBe(true);
  finish();
  await flush();
  expect(layer.classList.contains("note-pop-in")).toBe(false);
});
