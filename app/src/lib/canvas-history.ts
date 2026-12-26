/** Undo and redo for board changes. Text edits keep their own history in the editor. */
export interface HistoryEntry {
  label: string;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
}

export const HISTORY_LIMIT = 100;
const MERGE_MS = 800;

type Move = (ids: string[], dx: number, dy: number) => Promise<void>;
type Translation = { move: Move; dx: number; dy: number };

export function createHistory() {
  let past: HistoryEntry[] = [];
  let future: HistoryEntry[] = [];
  let merge: { key: string; at: number; translation?: Translation } | null = null;
  // One step at a time: storage writes must land in the order people pressed keys.
  let queue: Promise<unknown> = Promise.resolve();

  let generation = 0;
  let pendingRecords = 0;

  function enqueue<T>(run: () => Promise<T>) {
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result;
  }

  async function step(direction: "undo" | "redo", wanted?: HistoryEntry) {
    const from = direction === "undo" ? past : future;
    const entry = wanted ?? from.at(-1);
    if (!entry || !from.includes(entry)) return null;
    merge = null;
    const board = generation;
    await entry[direction]();
    if (board !== generation) return null;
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

  function canMerge(key: string, now: number, move?: Move) {
    return merge?.key === key && merge.translation?.move === move && now - merge.at < MERGE_MS;
  }

  function append(entry: HistoryEntry) {
    future = [];
    past.push(entry);
    if (past.length > HISTORY_LIMIT) past = past.slice(-HISTORY_LIMIT);
  }

  // Forward writes start immediately. Record their results and subsequent
  // actions in key order, even if storage completes out of order.
  function record(run: () => void, write?: Promise<void>) {
    if (!write && !pendingRecords) return run();
    const board = generation;
    const saved = write?.then(
      () => true,
      () => false,
    );
    pendingRecords++;
    void enqueue(async () => {
      const ok = !saved || (await saved);
      pendingRecords--;
      if (ok && board === generation) run();
    });
  }

  return {
    nudge(ids: string[], dx: number, dy: number, move: Move, now = Date.now()) {
      const write = move(ids, dx, dy);
      record(() => {
        const key = JSON.stringify(ids);
        if (canMerge(key, now, move)) {
          merge.translation.dx += dx;
          merge.translation.dy += dy;
          merge.at = now;
          return;
        }
        const total = { move, dx, dy };
        const replay = async (sign: number) => {
          if (total.dx || total.dy) await move(ids, sign * total.dx, sign * total.dy);
        };
        append({ label: "move", undo: () => replay(-1), redo: () => replay(1) });
        merge = { key, at: now, translation: total };
      }, write);
      return write;
    },
    push(entry: HistoryEntry, options?: { mergeKey: string; now?: number }) {
      const now = options?.now ?? Date.now();
      record(() => {
        const last = past.at(-1);
        if (options && last && canMerge(options.mergeKey, now)) {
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
          append(entry);
        }
        merge = options ? { key: options.mergeKey, at: now } : null;
      });
    },
    undo: () => enqueue(() => step("undo")),
    redo: () => enqueue(() => step("redo")),
    /** Undo one known step, such as the delete a toast describes. */
    undoEntry: (entry: HistoryEntry) => enqueue(() => step("undo", entry)),
    clear() {
      generation++;
      past = [];
      future = [];
      merge = null;
    },
  };
}

export type CanvasHistory = ReturnType<typeof createHistory>;
export const canvasHistory = createHistory();
