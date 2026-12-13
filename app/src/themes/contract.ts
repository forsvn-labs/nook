import type { ComponentType, PropsWithChildren } from "react";
import type { NoteData } from "@/lib/note-context";
import type { NoteColor } from "@/lib/constants";

export type Item =
  | "video"
  | "link"
  | "image"
  | "gif"
  | "short"
  | "rich"
  | "post"
  | "song"
  | "file"
  | "color"
  | "code"
  | "map"
  | "checklist"
  | "voice";
export type Cue = "pickup" | "land" | "delete";
export type SkinProps = PropsWithChildren<{ note: Readonly<NoteData>; item: Item }>;
export type Chrome = "add" | "search" | "zoom" | "board";

export interface BoardTheme {
  id: string;
  name: string;
  mode: "light" | "dark";
  tokens: {
    canvas: string;
    panel: string;
    muted: string;
    ink: string;
    secondary: string;
    action: string;
    actionInk: string;
    error: string;
    errorInk: string;
    border: string;
    focus: string;
    notes: Record<NoteColor, string>;
    fonts: Record<"display" | "body" | "mono", string>;
    radius: string;
    shadow: string;
  };
  Mark: ComponentType;
  Background?: ComponentType;
  Poster: ComponentType<{ item: Item }>;
  empty: { title: string; detail: string; action: "paste" | "file" };
  drop: string;
  chrome?: Partial<Record<Chrome, ComponentType<PropsWithChildren>>>;
  skins?: Partial<Record<Item, ComponentType<SkinProps>>>;
  motion: {
    landing: "bounce" | "ripple" | "fade";
    landMs: number;
    lift: number;
    wobbleMs: number;
    deleteMs: number;
  };
  sound?: (cue: Cue, audio: AudioContext) => void;
}

export function variables({ tokens: t, motion }: BoardTheme) {
  return {
    "--canvas-bg": t.canvas,
    "--background": t.canvas,
    "--foreground": t.ink,
    "--card": t.panel,
    "--card-foreground": t.ink,
    "--popover": t.panel,
    "--popover-foreground": t.ink,
    "--input": t.panel,
    "--border": t.border,
    "--input-border": t.border,
    "--ring": t.focus,
    "--muted": t.muted,
    "--muted-foreground": t.secondary,
    "--accent": t.muted,
    "--accent-foreground": t.ink,
    "--primary": t.action,
    "--primary-foreground": t.actionInk,
    "--yellow-500": t.action,
    "--secondary": t.notes.pink,
    "--secondary-foreground": t.ink,
    "--pink-400": t.notes.pink,
    "--destructive": t.error,
    "--destructive-foreground": t.errorInk,
    "--rust-600": t.error,
    "--surface-note": t.notes.default,
    "--note-border": t.border,
    "--radius": t.radius,
    "--shadow-sticky": t.shadow,
    "--land-time": `${motion.landMs}ms`,
    "--lift": `${-motion.lift}px`,
    "--wobble-time": `${motion.wobbleMs}ms`,
    "--delete-time": `${motion.deleteMs}ms`,
    ...Object.fromEntries(
      Object.entries(t.fonts).map(([key, name]) => [
        `--font-${key}`,
        `"${name}", ${key === "mono" ? "monospace" : "sans-serif"}`,
      ]),
    ),
    ...Object.fromEntries(
      Object.entries(t.notes).flatMap(([key, color]) => [
        [`--note-bg-${key}`, color],
        [`--note-swatch-${key}`, color],
      ]),
    ),
  };
}
