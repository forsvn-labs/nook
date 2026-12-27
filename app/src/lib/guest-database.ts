import type { NoteData, NotePatch, NoteUpdates } from "./note-context";

export const GUEST_DATABASE = "nook-guest-state";
export const LEGACY_GUEST_STORAGE_KEY = "nook_guest_notes";

export function readLegacyGuestNotes(): NoteData[] {
  const raw = localStorage.getItem(LEGACY_GUEST_STORAGE_KEY);
  const notes: unknown = raw === null ? [] : JSON.parse(raw);
  if (
    !Array.isArray(notes) ||
    notes.some((n) => !n || Object.prototype.toString.call(n._id) !== "[object String]")
  ) {
    throw new Error("Guest storage cannot be read. Keep the original browser data for recovery.");
  }
  return notes;
}

const EDIT_PREFIX = "nook_guest_edit_";
const BATCH_PREFIX = "nook_guest_batch_";
let batchTail: string | undefined;
const writer = crypto.randomUUID();
let sequence = 0;

// A synchronous write-ahead record protects editor input before an async save.
// Each edit has its own key, so a stale tab cannot replace another tab's journal.
export function journalGuestEdit(id: string, updates: NoteUpdates) {
  journalGuestEdits([{ id, updates }]);
}

// One synchronous write makes the entire selection recoverable or rejects it
// on quota failure. Keep the original wire format for single-card edits.
export function journalGuestEdits(patches: NotePatch[]) {
  const seq = ++sequence;
  // Older tabs understand only single edits. Hide the batch and following
  // edits until commit so an old reader cannot advance past this writer's batch.
  const prefix = patches.length > 1 || batchTail ? BATCH_PREFIX : EDIT_PREFIX;
  const key = prefix + writer + "_" + seq;
  const entry = patches.length === 1 ? patches[0] : { patches };
  localStorage.setItem(key, JSON.stringify({ ...entry, issued: Date.now(), writer, seq }));
  if (prefix === BATCH_PREFIX) batchTail = key;
}

function pendingEdits() {
  const edits: Array<{
    key: string;
    patches: NotePatch[];
    issued: number;
    writer: string;
    seq: number;
  }> = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(EDIT_PREFIX) && !key?.startsWith(BATCH_PREFIX)) continue;
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    const edit = JSON.parse(raw);
    const patches = edit?.patches ?? [edit];
    if (
      !edit ||
      !Array.isArray(patches) ||
      patches.length === 0 ||
      Object.prototype.toString.call(edit.writer) !== "[object String]" ||
      !Number.isSafeInteger(edit.seq) ||
      edit.seq < 1 ||
      !Number.isFinite(edit.issued)
    ) {
      throw new Error("Cannot recover a guest edit. Keep browser storage for recovery.");
    }
    const stringFields = new Set([
      "title",
      "description",
      "color",
      "kind",
      "mime",
      "fileName",
      "storageId",
      "href",
      "htmlAlt",
      "unfurlTitle",
      "unfurlDescription",
      "unfurlImage",
      "unfurlFavicon",
      "textPreview",
    ]);
    const numberFields = new Set([
      "x",
      "y",
      "width",
      "height",
      "zIndex",
      "fileSize",
      "aspectRatio",
    ]);
    for (const patch of patches) {
      if (
        !patch ||
        Object.prototype.toString.call(patch.id) !== "[object String]" ||
        Object.prototype.toString.call(patch.updates) !== "[object Object]"
      ) {
        throw new Error("Cannot recover a guest edit. Keep browser storage for recovery.");
      }
      for (const [field, value] of Object.entries(patch.updates)) {
        if (stringFields.has(field) && Object.prototype.toString.call(value) === "[object String]")
          continue;
        if (numberFields.has(field) && Number.isFinite(value)) continue;
        throw new Error("Cannot recover an invalid guest edit. Keep browser storage for recovery.");
      }
    }
    edits.push({ ...edit, patches, key });
  }
  return edits.sort((a, b) => (a.writer === b.writer ? a.seq - b.seq : a.issued - b.issued));
}

/** A single readwrite transaction owns initialization, limits, and each mutation.
 * The legacy key is never overwritten or removed. Blobs stay in their existing DB.
 */
export async function transactGuestNotes(
  change: "read" | ((notes: NoteData[]) => NoteData[]),
): Promise<NoteData[]> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(GUEST_DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("state");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Cannot open guest storage"));
    request.onblocked = () => reject(new Error("Close older Nook tabs, then try again."));
  });
  try {
    return await new Promise<NoteData[]>((resolve, reject) => {
      const tx = db.transaction("state", "readwrite");
      const store = tx.objectStore("state");
      let next: NoteData[];
      let consumed: string[] = [];
      tx.oncomplete = () => {
        // Failure to remove a journal entry is safe: its ID is committed too.
        for (const key of consumed) {
          if (key === batchTail) batchTail = undefined;
          try {
            localStorage.removeItem(key);
          } catch {
            /* replay dedupes */
          }
        }
        resolve(next);
      };
      tx.onabort = () => reject(tx.error ?? new Error("Guest save was interrupted. Try again."));
      tx.onerror = () =>
        reject(tx.error ?? new Error("Guest storage is full or unavailable. Try again."));
      const request = store.get("notes");
      request.onsuccess = () => {
        try {
          const edits = pendingEdits();
          const state = request.result;
          const applied = new Map<string, number>(state?.applied ?? []);
          let notes: NoteData[] = state?.notes ?? readLegacyGuestNotes();
          const changes = new Map<string, NoteUpdates>();
          for (const edit of edits) {
            if ((applied.get(edit.writer) ?? 0) >= edit.seq) continue;
            applied.set(edit.writer, edit.seq);
            for (const { id, updates } of edit.patches) {
              changes.set(id, { ...changes.get(id), ...updates });
            }
          }
          if (changes.size) {
            notes = notes.map((n) => {
              const patch = changes.get(n._id);
              return patch
                ? { ...n, ...patch, _id: n._id, boardId: n.boardId, userId: n.userId }
                : n;
            });
          }
          next = change === "read" ? notes : change(notes);
          // A callback can mutate in place. Only a clean read can skip the write.
          if (change === "read" && state?.notes != null && edits.length === 0) return;
          consumed = edits.map((edit) => edit.key);
          // One watermark per editor tab prevents replay after interrupted cleanup.
          store.put({ notes: next, applied: [...applied] }, "notes");
        } catch (error) {
          tx.abort();
          reject(error);
        }
      };
    });
  } finally {
    db.close();
  }
}
