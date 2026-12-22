/** Undo and redo for board changes. Text edits keep their own history in the editor. */
export interface HistoryEntry {
  label: string;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
}

export const HISTORY_LIMIT = 100;
const MERGE_MS = 800;

export function createHistory() {
  let past: HistoryEntry[] = [];
  let future: HistoryEntry[] = [];
  let merge: { key: string; at: number } | null = null;
  // One step at a time: storage writes must land in the order people pressed keys.
  let queue: Promise<unknown> = Promise.resolve();

  function enqueue(run: () => Promise<string | null>): Promise<string | null> {
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result;
  }

  async function step(direction: "undo" | "redo", wanted?: HistoryEntry) {
    const from = direction === "undo" ? past : future;
    const entry = wanted ?? from.at(-1);
    if (!entry || !from.includes(entry)) return null;
    merge = null;
    await entry[direction]();
    // Move the entry only after it worked, so a failed step can run again.
    if (direction === "undo") {
      past = past.filter((item) => item !== entry);
      future.push(entry);
    } else {
      future = future.filter((item) => item !== entry);
      past.push(entry);
    }
    return entry.label;
  }

  return {
    push(entry: HistoryEntry, options?: { mergeKey: string; now?: number }) {
      const now = options?.now ?? Date.now();
      const last = past.at(-1);
      future = [];
      if (options && last && merge?.key === options.mergeKey && now - merge.at < MERGE_MS) {
        past[past.length - 1] = {
          label: entry.label,
          undo: async () => {
            await entry.undo();
            await last.undo();
          },
          redo: async () => {
            await last.redo();
            await entry.redo();
          },
        };
      } else {
        past.push(entry);
        if (past.length > HISTORY_LIMIT) past = past.slice(-HISTORY_LIMIT);
      }
      merge = options ? { key: options.mergeKey, at: now } : null;
    },
    undo: () => enqueue(() => step("undo")),
    redo: () => enqueue(() => step("redo")),
    /** Undo one known step, such as the delete a toast describes. */
    undoEntry: (entry: HistoryEntry) => enqueue(() => step("undo", entry)),
    clear() {
      past = [];
      future = [];
      merge = null;
    },
  };
}

export type CanvasHistory = ReturnType<typeof createHistory>;
export const canvasHistory = createHistory();
