/**
 * What people last pressed with. A mouse click selects a card and a double
 * click opens it, like other canvas tools. A finger has no hover or double
 * click habit, so a tap opens. A keyboard "click" (detail 0) also opens.
 */
let lastPointer = "mouse";
let focusedByPointer = false;

/** Start listening. The board calls this once; the result stops it. */
export function watchPointer(): () => void {
  const onPointer = (event: PointerEvent) => {
    lastPointer = event.pointerType || "mouse";
    focusedByPointer = true;
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Tab") focusedByPointer = false;
  };
  window.addEventListener("pointerdown", onPointer, { capture: true, passive: true });
  window.addEventListener("keydown", onKey, { capture: true, passive: true });
  return () => {
    window.removeEventListener("pointerdown", onPointer, { capture: true });
    window.removeEventListener("keydown", onKey, { capture: true });
  };
}

export function clickOpens(event: { detail: number }): boolean {
  return event.detail === 0 || lastPointer === "touch";
}

/** True when a press, not Tab, moved focus. Space then pans instead of selecting. */
export function focusCameFromPointer(): boolean {
  return focusedByPointer;
}

/**
 * A drag that ends over a button or link must not also click it. A mouse click
 * follows its release at once. A finger's click can come later, so wait for it
 * until the next press.
 */
export function suppressNextClick() {
  const stop = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    off();
  };
  const off = () => {
    clearTimeout(timer);
    window.removeEventListener("click", stop, { capture: true });
    window.removeEventListener("pointerdown", off, { capture: true });
  };
  const timer = setTimeout(off, lastPointer === "touch" ? 400 : 0);
  window.addEventListener("click", stop, { capture: true });
  window.addEventListener("pointerdown", off, { capture: true });
}
