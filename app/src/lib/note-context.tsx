import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useNotes, useNoteMutations } from "./convex-hooks";
import type { Id } from "../../convex/_generated/dataModel";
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

export interface NoteActions {
  createNote: (args: CreateNoteArgs) => Promise<string>;
  updateNote: (id: string, updates: NoteUpdates) => Promise<void>;
  updateNotePosition: (id: string, x: number, y: number) => Promise<void>;
  bringToFront: (id: string) => Promise<void>;
  trashNote: (id: string) => Promise<void>;
  restoreNote: (id: string) => Promise<void>;
  bulkTrash: (ids: string[]) => Promise<void>;
  bulkUpdatePositions: (updates: { id: string; x: number; y: number }[]) => Promise<void>;
  bulkUpdateColor: (ids: string[], color: string) => Promise<void>;
  importNotes?: (notes: NoteData[]) => Promise<void>;
}

export interface NoteContextValue {
  notes: NoteData[] | undefined;
  actions: NoteActions;
}

const nid = (id: string) => {
  // SAFETY: canvas ids for signed-in boards are Convex note document ids.
  return id as Id<"notes">;
};
const bid = (id: string) => {
  // SAFETY: the current board id is a Convex boards document id.
  return id as Id<"boards">;
};

const NoteContext = createContext<NoteContextValue | null>(null);

export function useNoteContext(): NoteContextValue {
  const ctx = useContext(NoteContext);
  if (!ctx) throw new Error("useNoteContext must be used within a NoteProvider");
  return ctx;
}

interface AuthNoteProviderProps {
  boardId: string;
  children: ReactNode;
}

export function AuthNoteProvider({ boardId, children }: AuthNoteProviderProps) {
  const allNotes = useNotes(bid(boardId));
  const mutations = useNoteMutations();

  const actions: NoteActions = useMemo(() => ({
    createNote: (args) => mutations.createNote({
      ...args,
      boardId: bid(args.boardId),
      // SAFETY: storage ids are minted by Convex _storage after upload.
      storageId: args.storageId as Id<"_storage"> | undefined,
    }),
    updateNote: (id, updates) => mutations.updateNote(nid(id), {
      ...updates,
      // SAFETY: storage ids are minted by Convex _storage after upload.
      storageId: updates.storageId as Id<"_storage"> | undefined,
    }),
    updateNotePosition: (id, x, y) => mutations.updateNotePosition(nid(id), x, y),
    bringToFront: (id) => mutations.bringToFront(nid(id)),
    trashNote: (id) => mutations.trashNote(nid(id)),
    restoreNote: (id) => mutations.restoreNote(nid(id)),
    bulkTrash: (ids) => mutations.bulkTrash(ids.map(nid)),
    bulkUpdatePositions: (updates) => mutations.bulkUpdatePositions(updates.map(u => ({ ...u, id: nid(u.id) }))),
    bulkUpdateColor: (ids, color) => mutations.bulkUpdateColor(ids.map(nid), color),
  }), [mutations]);

  const value: NoteContextValue = useMemo(() => ({
    // SAFETY: Convex note documents share the canvas NoteData field set.
    notes: allNotes as NoteData[] | undefined,
    actions,
  }), [allNotes, actions]);

  return <NoteContext.Provider value={value}>{children}</NoteContext.Provider>;
}

interface GuestNoteProviderProps {
  children: ReactNode;
}

export function GuestNoteProvider({ children }: GuestNoteProviderProps) {
  const notes = useGuestStore(s => s.notes);
  const actions = useGuestStore(s => s.actions);

  const value: NoteContextValue = useMemo(() => ({
    notes,
    actions,
  }), [notes, actions]);

  return <NoteContext.Provider value={value}>{children}</NoteContext.Provider>;
}

export function noteKind(note: NoteData): CardKind {
  return note.kind ?? "note";
}
