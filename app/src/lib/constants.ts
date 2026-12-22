export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;
/** Each zoom key or button press multiplies the zoom, so steps feel even. */
export const ZOOM_FACTOR = 1.15;
export const DEFAULT_NOTE_WIDTH = 240;
export const DEFAULT_NOTE_HEIGHT = 240;
export const DEFAULT_NOTE_TITLE = "New note";
export const DEFAULT_CANVAS = { panX: 0, panY: 0, zoom: 1 } as const;

// ── Interaction thresholds ──
/** Squared pixel distance before a pointer gesture activates (drag/marquee). */
export const DRAG_ACTIVATION_DIST_SQ = 9; // 3px
/** A finger wobbles more than a mouse. */
export const TOUCH_ACTIVATION_DIST_SQ = 64; // 8px
export const MARQUEE_ACTIVATION_DIST_SQ = 9; // 3px

// ── Animation durations (must match corresponding CSS values in animations.css) ──
export const TEAR_DURATION_MS = 220;
export const DRAG_LIFT_DURATION_MS = 100; // CSS: drag-overlay-scale-up 0.1s

// ── Note background colors ──
export type NoteColor =
  | "default"
  | "yellow"
  | "pink"
  | "blue"
  | "green"
  | "lavender"
  | "peach"
  | "mint";

export const NOTE_COLORS: { name: NoteColor; label: string }[] = [
  { name: "default", label: "Paper" },
  { name: "yellow", label: "Butter" },
  { name: "pink", label: "Coral" },
  { name: "blue", label: "Sky" },
  { name: "green", label: "Sage" },
  { name: "lavender", label: "Lavender" },
  { name: "peach", label: "Peach" },
  { name: "mint", label: "Mint" },
];

export function parseNoteColor(value: string | undefined): NoteColor {
  for (const color of NOTE_COLORS) {
    if (color.name === value) return color.name;
  }
  return "default";
}
