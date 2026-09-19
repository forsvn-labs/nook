import { create } from "zustand";
import type { NoteData, NoteActions, CreateNoteArgs } from "./note-context";
import { PLAN_LIMITS } from "../../shared/plans";
import { safeLocalStorageGet, safeLocalStorageSet } from "./utils";
import { clearGuestBlobs } from "./guest-blobs";

export const GUEST_NOTE_LIMIT = PLAN_LIMITS.free.maxNotesPerBoard;
export const GUEST_BOARD_ID = "guest-board";
export const GUEST_STORAGE_KEY = "nook_guest_notes";

export function readGuestNotes(): NoteData[] {
  const notes = safeLocalStorageGet<unknown>(GUEST_STORAGE_KEY, []);
  // SAFETY: guest storage is JSON written by this store in the NoteData shape.
  return Array.isArray(notes) ? (notes as NoteData[]) : [];
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function saveNotes(notes: NoteData[]) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    safeLocalStorageSet(GUEST_STORAGE_KEY, JSON.stringify(notes));
  }, 200);
}

export function clearGuestNotes() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  useGuestStore.setState({ notes: [] });
  try {
    localStorage.removeItem(GUEST_STORAGE_KEY);
  } catch { /* ignore */ }
  void clearGuestBlobs();
}

interface GuestStoreState {
  notes: NoteData[];
  actions: NoteActions;
}

function cardFromArgs(id: string, args: CreateNoteArgs): NoteData {
  return {
    _id: id,
    _creationTime: Date.now(),
    userId: "guest",
    boardId: args.boardId,
    title: args.title,
    description: args.description,
    color: args.color,
    x: args.x,
    y: args.y,
    width: args.width,
    height: args.height,
    zIndex: args.zIndex,
    trashed: false,
    kind: args.kind,
    mime: args.mime,
    fileName: args.fileName,
    fileSize: args.fileSize,
    href: args.href,
    htmlAlt: args.htmlAlt,
    unfurlTitle: args.unfurlTitle,
    unfurlDescription: args.unfurlDescription,
    unfurlImage: args.unfurlImage,
    unfurlFavicon: args.unfurlFavicon,
    aspectRatio: args.aspectRatio,
    textPreview: args.textPreview,
    storageId: args.storageId,
  };
}

export const useGuestStore = create<GuestStoreState>((set, get) => {
  const mutateNotes = (fn: (notes: NoteData[]) => NoteData[]) => {
    set(state => {
      const next = fn(state.notes);
      saveNotes(next);
      return { notes: next };
    });
  };

  const patchNote = (id: string, patch: Partial<NoteData>) => {
    mutateNotes(notes => notes.map(n => n._id === id ? { ...n, ...patch } : n));
  };

  const actions: NoteActions = {
    createNote: async (args) => {
      const activeCount = get().notes.filter(n => !n.trashed).length;
      if (activeCount >= GUEST_NOTE_LIMIT) {
        throw new Error("NoteLimitReached");
      }
      const id = crypto.randomUUID();
      const note = cardFromArgs(id, args);
      mutateNotes(notes => [...notes, note]);
      return id;
    },

    updateNote: async (id, updates) => {
      patchNote(id, updates);
    },

    updateNotePosition: async (id, x, y) => {
      patchNote(id, { x, y });
    },

    bringToFront: async (id) => {
      const maxZ = Math.max(0, ...get().notes.map(n => n.zIndex));
      patchNote(id, { zIndex: maxZ + 1 });
    },

    trashNote: async (id) => {
      patchNote(id, { trashed: true, trashedAt: Date.now() });
    },

    restoreNote: async (id) => {
      const activeCount = get().notes.filter(n => !n.trashed && n._id !== id).length;
      if (activeCount >= GUEST_NOTE_LIMIT) {
        throw new Error("NoteLimitReached");
      }
      patchNote(id, { trashed: false, trashedAt: undefined });
    },

    bulkTrash: async (ids) => {
      const idSet = new Set(ids);
      mutateNotes(notes =>
        notes.map(n => idSet.has(n._id) ? { ...n, trashed: true, trashedAt: Date.now() } : n)
      );
    },

    bulkUpdatePositions: async (updates) => {
      const map = new Map(updates.map(u => [u.id, u]));
      mutateNotes(notes =>
        notes.map(n => {
          const u = map.get(n._id);
          return u ? { ...n, x: u.x, y: u.y } : n;
        })
      );
    },

    bulkUpdateColor: async (ids, color) => {
      const idSet = new Set(ids);
      mutateNotes(notes =>
        notes.map(n => idSet.has(n._id) ? { ...n, color } : n)
      );
    },

    importNotes: async (incoming) => {
      const activeCount = get().notes.filter(n => !n.trashed).length;
      const room = Math.max(0, GUEST_NOTE_LIMIT - activeCount);
      if (room === 0) throw new Error("NoteLimitReached");
      mutateNotes(notes => [...notes, ...incoming.slice(0, room)]);
    },
  };

  return {
    notes: readGuestNotes(),
    actions,
  };
});
