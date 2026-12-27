import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useGuestStore } from "./guest-store";
import type { CardFields } from "./card-fields";
import type { CardKind } from "./ingest/kinds";

export interface NoteData extends CardFields {
  _id: string;
  _creationTime: number;
  userId: string;
  boardId: string;
  title: string;
  description?: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  trashed: boolean;
  trashedAt?: number;
}

export interface CreateNoteArgs extends CardFields {
  boardId: string;
  title: string;
  description?: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface NoteUpdates extends CardFields {
  title?: string;
  description?: string;
  color?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  zIndex?: number;
}

export interface NotePatch {
  id: string;
  updates: NoteUpdates;
}

export interface NoteActions {
  createNote: (args: CreateNoteArgs) => Promise<string>;
  updateNote: (id: string, updates: NoteUpdates) => Promise<void>;
  updateNotePosition: (id: string, x: number, y: number) => Promise<void>;
  bringToFront: (id: string) => Promise<void>;
  trashNote: (id: string) => Promise<void>;
  restoreNote: (id: string) => Promise<void>;
  bulkRestore: (ids: string[]) => Promise<void>;
  bulkUpdateNotes: (patches: NotePatch[]) => Promise<void>;
  bulkTrash: (ids: string[]) => Promise<void>;
  bulkUpdatePositions: (updates: { id: string; x: number; y: number }[]) => Promise<void>;
  bulkUpdateColor: (ids: string[], color: string) => Promise<void>;
  importNotes?: (notes: NoteData[], canCommit?: () => boolean) => Promise<void>;
}

export interface NoteContextValue {
  notes: NoteData[] | undefined;
  actions: NoteActions;
}

const NoteContext = createContext<NoteContextValue | null>(null);

export function useNoteContext(): NoteContextValue {
  const ctx = useContext(NoteContext);
  if (!ctx) throw new Error("useNoteContext must be used within a NoteProvider");
  return ctx;
}

export function NoteProvider({
  value,
  children,
}: {
  value: NoteContextValue;
  children: ReactNode;
}) {
  return <NoteContext.Provider value={value}>{children}</NoteContext.Provider>;
}

interface GuestNoteProviderProps {
  children: ReactNode;
}

export function GuestNoteProvider({ children }: GuestNoteProviderProps) {
  const notes = useGuestStore((s) => s.notes);
  const actions = useGuestStore((s) => s.actions);

  const value: NoteContextValue = useMemo(
    () => ({
      notes,
      actions,
    }),
    [notes, actions],
  );

  return <NoteProvider value={value}>{children}</NoteProvider>;
}

export function noteKind(note: NoteData): CardKind {
  return note.kind ?? "note";
}
