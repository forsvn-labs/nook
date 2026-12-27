import { create } from "zustand";
import { forgetPreviewUrl, hasPreviewUrls, subscribePreview } from "./ingest/preview";
import type { NoteData, NoteActions, CreateNoteArgs } from "./note-context";
import { transactGuestNotes, journalGuestEdit, journalGuestEdits } from "./guest-database";
import { putGuestBlob, deleteGuestBlob } from "./guest-blobs";
import type { CardDraft } from "./ingest";
import { placeCards, type Point, type Rect } from "./canvas-geometry";
import { PLAN_LIMITS } from "../../shared/plans";

export const GUEST_NOTE_LIMIT = PLAN_LIMITS.free.maxNotesPerBoard;
export const GUEST_BOARD_ID = "guest-board";
export { LEGACY_GUEST_STORAGE_KEY } from "./guest-database";
export const GUEST_STORAGE_KEY = "nook_guest_notes"; // Legacy recovery source only.

export async function readGuestNotes(): Promise<NoteData[]> {
  return transactGuestNotes("read");
}

export async function refreshGuestNotes() {
  useGuestStore.setState({ notes: await readGuestNotes() });
}

async function writeGuestNotes(change: (notes: NoteData[]) => NoteData[]) {
  publishGuestNotes(await transactGuestNotes(change));
}

function publishGuestNotes(next: NoteData[]) {
  useGuestStore.setState({ notes: next });
  channel?.postMessage("changed");
}

export async function nudgeGuestNotes(ids: string[], dx: number, dy: number) {
  const selected = new Set(ids);
  await writeGuestNotes((notes) =>
    notes.map((n) => (selected.has(n._id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
  );
}

// Remove only unchanged cards from the exact successful migration snapshot.
// Keep blobs: another tab/import may still reference them; no cross-store delete.
export async function clearGuestNotes(snapshot?: NoteData[]) {
  const migrated = new Map(
    (snapshot ?? (await readGuestNotes())).map((n) => [n._id, JSON.stringify(n)]),
  );
  await writeGuestNotes((notes) => notes.filter((n) => migrated.get(n._id) !== JSON.stringify(n)));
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

/** Return null to use per-file saves for mixed drops or a failed transaction. */
export async function tryDropGuestNotes(
  drafts: CardDraft[],
  origin: Point,
  occupiedRects: (active: NoteData[]) => Rect[],
  topZ: number,
) {
  if (drafts.length < 2 || drafts.some((draft) => draft.kind !== "note" || draft.blob)) return null;

  const ids: string[] = [];
  let zIndex = topZ;
  // Capacity, placement and stacking must include cards committed by other tabs.
  const next = await transactGuestNotes((notes) => {
    const active = notes.filter((note) => !note.trashed);
    const incoming = drafts.slice(0, Math.max(0, GUEST_NOTE_LIMIT - active.length));
    const points = placeCards(incoming, origin, occupiedRects(active));
    for (const note of active) zIndex = Math.max(zIndex, note.zIndex);
    const added = incoming.map((draft, i) => {
      const id = crypto.randomUUID();
      ids.push(id);
      return cardFromArgs(id, {
        ...draft,
        ...points[i],
        boardId: GUEST_BOARD_ID,
        zIndex: ++zIndex,
      });
    });
    return [...notes, ...added];
  }).catch(() => null);
  // Only retry before commit. A failed notification must never duplicate the drop.
  if (!next) return null;
  publishGuestNotes(next);
  return { ids, zIndex };
}

export async function createGuestCard(args: CreateNoteArgs, blob?: Blob) {
  const id = crypto.randomUUID();
  // Stage bytes first. A crash can leave unreferenced bytes, never an acknowledged
  // new card pointing at bytes that have not committed yet.
  if (blob) await putGuestBlob(id, blob);
  try {
    await writeGuestNotes((notes) => {
      if (notes.filter((n) => !n.trashed).length >= GUEST_NOTE_LIMIT)
        throw new Error("NoteLimitReached");
      return [...notes, cardFromArgs(id, args)];
    });
    return id;
  } catch (error) {
    if (blob) await deleteGuestBlob(id).catch(() => {});
    throw error;
  }
}

export const useGuestStore = create<GuestStoreState>(() => {
  const mutateNotes = writeGuestNotes;
  const patchNote = (id: string, patch: Partial<NoteData>) =>
    mutateNotes((notes) => notes.map((n) => (n._id === id ? { ...n, ...patch } : n)));

  const bulkRestore = async (ids: string[]) => {
    if (!ids.length) return;
    const selected = new Set(ids);
    await mutateNotes((notes) => {
      const active = notes.filter((n) => !n.trashed || selected.has(n._id));
      if (active.length > GUEST_NOTE_LIMIT) throw new Error("NoteLimitReached");
      return notes.map((n) =>
        selected.has(n._id) ? { ...n, trashed: false, trashedAt: undefined } : n,
      );
    });
  };

  const actions: NoteActions = {
    createNote: createGuestCard,

    updateNote: async (id, updates) => {
      journalGuestEdit(id, updates);
      await writeGuestNotes((notes) => notes);
    },

    updateNotePosition: async (id, x, y) => {
      await patchNote(id, { x, y });
    },

    bringToFront: async (id) => {
      await mutateNotes((notes) => {
        const maxZ = Math.max(0, ...notes.map((n) => n.zIndex));
        return notes.map((n) => (n._id === id ? { ...n, zIndex: maxZ + 1 } : n));
      });
    },

    trashNote: async (id) => {
      await patchNote(id, { trashed: true, trashedAt: Date.now() });
    },

    restoreNote: (id) => bulkRestore([id]),
    bulkRestore,

    bulkUpdateNotes: async (patches) => {
      if (!patches.length) return;
      journalGuestEdits(patches);
      await writeGuestNotes((notes) => notes);
    },

    bulkTrash: async (ids) => {
      const idSet = new Set(ids);
      await mutateNotes((notes) =>
        notes.map((n) => (idSet.has(n._id) ? { ...n, trashed: true, trashedAt: Date.now() } : n)),
      );
    },

    bulkUpdatePositions: async (updates) => {
      const map = new Map(updates.map((u) => [u.id, u]));
      await mutateNotes((notes) =>
        notes.map((n) => {
          const u = map.get(n._id);
          return u ? { ...n, x: u.x, y: u.y } : n;
        }),
      );
    },

    bulkUpdateColor: async (ids, color) => {
      const idSet = new Set(ids);
      await mutateNotes((notes) => notes.map((n) => (idSet.has(n._id) ? { ...n, color } : n)));
    },

    importNotes: async (incoming, canCommit) => {
      await mutateNotes((notes) => {
        if (canCommit && !canCommit()) throw new Error("Import cancelled before commit");
        const ids = new Set(notes.map((n) => n._id));
        const fresh = incoming.filter((n) => !ids.has(n._id));
        if (
          notes.filter((n) => !n.trashed).length + fresh.filter((n) => !n.trashed).length >
          GUEST_NOTE_LIMIT
        )
          throw new Error("NoteLimitReached");
        return [...notes, ...fresh];
      });
    },
  };

  return {
    notes: [],
    actions,
  };
});

// Share the board's existing filter. Only active cards (at most 50) participate
// in the comparison, even when the history contains years of trash.
const activeBySnapshot = new WeakMap<NoteData[], NoteData[]>();
export function activeGuestNotes(notes: NoteData[]) {
  let active = activeBySnapshot.get(notes);
  if (!active) {
    active = notes.filter((note) => !note.trashed);
    activeBySnapshot.set(notes, active);
  }
  return active;
}

// Both local commits and cross-tab refreshes publish here. Optimistic UI
// changes and aborted transactions never reach the store.
useGuestStore.subscribe(({ notes }, previous) => {
  if (!hasPreviewUrls() || notes === previous.notes) return;
  const before = activeGuestNotes(previous.notes);
  const after = activeGuestNotes(notes);
  if (before.every((note, i) => note._id === after[i]?._id)) return;
  const remaining = new Set(after.map((note) => note._id));
  for (const note of before) {
    if (!remaining.has(note._id)) forgetPreviewUrl(note._id);
  }
});

// A read or link fetch can finish after trash. A missing ID can still be a
// staged import or a remote card, so only discard confirmed guest trash.
subscribePreview((id) => {
  const { notes } = useGuestStore.getState();
  if (activeGuestNotes(notes).some((note) => note._id === id)) return;
  if (notes.some((note) => note._id === id && note.trashed)) forgetPreviewUrl(id);
});

// Notifications carry no user data. The database remains the authority.
const channel =
  typeof window !== "undefined" && typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("nook-guest-state")
    : null;
if (channel) {
  let refreshing = false;
  let refreshAgain = false;
  channel.onmessage = async () => {
    if (refreshing) {
      refreshAgain = true;
      return;
    }
    refreshing = true;
    do {
      // A commit during this read may be newer than its snapshot, even if the read fails.
      refreshAgain = false;
      await refreshGuestNotes().catch(() => {});
    } while (refreshAgain);
    refreshing = false;
  };
}
