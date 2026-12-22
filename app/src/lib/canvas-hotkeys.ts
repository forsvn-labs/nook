export type CanvasCommand =
  | "note"
  | "space"
  | "open"
  | "escape"
  | "delete"
  | "selectAll"
  | "copy"
  | "cut"
  | "duplicate"
  | "undo"
  | "redo"
  | "group"
  | "ungroup"
  | "palette"
  | "zoomIn"
  | "zoomOut"
  | "fit"
  | "zoomSelection"
  | "actualSize"
  | "help"
  | "arrow";

type KeyInput = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey"
> & { isComposing?: boolean };

const WITH_MOD = new Map<string, CanvasCommand>(
  Object.entries({
    a: "selectAll",
    c: "copy",
    x: "cut",
    d: "duplicate",
    z: "undo",
    y: "redo",
    g: "group",
    k: "palette",
    "=": "zoomIn",
    "+": "zoomIn",
    "-": "zoomOut",
    _: "zoomOut",
    "0": "actualSize",
  } satisfies Record<string, CanvasCommand>),
);
const WITH_MOD_SHIFT = new Map<string, CanvasCommand>(
  Object.entries({
    z: "redo",
    g: "ungroup",
    "=": "zoomIn",
    "+": "zoomIn",
    "-": "zoomOut",
    _: "zoomOut",
  } satisfies Record<string, CanvasCommand>),
);
const PLAIN = new Map<string, CanvasCommand>(
  Object.entries({
    n: "note",
    t: "note",
    f: "space",
    enter: "open",
    escape: "escape",
    delete: "delete",
    backspace: "delete",
    "=": "zoomIn",
    "+": "zoomIn",
    "-": "zoomOut",
    _: "zoomOut",
    "0": "fit",
    "?": "help",
    arrowleft: "arrow",
    arrowright: "arrow",
    arrowup: "arrow",
    arrowdown: "arrow",
  } satisfies Record<string, CanvasCommand>),
);

/** The board command for a key press, or null. The caller decides whether it applies. */
export function canvasCommand(event: KeyInput): CanvasCommand | null {
  if (event.isComposing || event.altKey) return null;
  // A Cyrillic or Greek layout reports its own letter; use the key position then.
  const letter = /^Key([A-Z])$/.exec(event.code)?.[1];
  const key =
    letter && !/^[a-z]$/i.test(event.key) ? letter.toLowerCase() : event.key.toLowerCase();
  if (event.metaKey || event.ctrlKey)
    return (event.shiftKey ? WITH_MOD_SHIFT : WITH_MOD).get(key) ?? null;
  if (event.shiftKey) {
    if (event.code === "Digit1") return "fit";
    if (event.code === "Digit2") return "zoomSelection";
    if (/^[a-z]$/.test(key) || key === "enter") return null;
  }
  return PLAIN.get(key) ?? null;
}

const isMac = () => typeof navigator !== "undefined" && /Mac|iP/.test(navigator.platform);

/** Printable key names, for example ["⌘", "G"] on a Mac and ["Ctrl", "G"] elsewhere. */
export function keyNames(keys: string): string[] {
  const mac = isMac();
  return keys
    .split(" ")
    .map((key) => (key === "Mod" ? (mac ? "⌘" : "Ctrl") : key === "Alt" && mac ? "⌥" : key));
}

export const SHORTCUTS: { title: string; items: [keys: string, action: string][] }[] = [
  {
    title: "Cards",
    items: [
      ["N", "New text card"],
      ["F", "New drop space"],
      ["Enter", "Open the selected card"],
      ["Esc", "Close the card, or clear the selection"],
      ["Backspace", "Delete the selected cards"],
      ["Mod V", "Paste as a card"],
    ],
  },
  {
    title: "Edit",
    items: [
      ["Mod Z", "Undo"],
      ["Mod Shift Z", "Redo"],
      ["Mod D", "Duplicate"],
      ["Mod C", "Copy"],
      ["Mod X", "Cut"],
      ["Mod G", "Group into a space"],
      ["Mod Shift G", "Take out of the space"],
    ],
  },
  {
    title: "Select and move",
    items: [
      ["Mod A", "Select all"],
      ["Shift click", "Add or remove a card"],
      ["Arrows", "Move the selection, or the view"],
      ["Shift Arrows", "Move further"],
      ["Alt drag", "Drag a copy"],
      ["Shift resize", "Lock or free the proportions"],
      ["Alt resize", "Resize from the center"],
    ],
  },
  {
    title: "View",
    items: [
      ["Space drag", "Pan"],
      ["Mod scroll", "Zoom at the pointer"],
      ["+", "Zoom in"],
      ["−", "Zoom out"],
      ["0", "Fit all cards"],
      ["Shift 2", "Zoom to the selection"],
      ["Mod 0", "100%"],
      ["Mod K", "Search and commands"],
      ["?", "This list"],
    ],
  },
];
