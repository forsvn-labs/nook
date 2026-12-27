const DB_NAME = "nook-guest-blobs";
const STORE = "blobs";
const DB_VERSION = 1;

type StoredMedia = { format: "nook.media.bytes.v1"; bytes: ArrayBuffer; mime: string };

function isStoredMedia(value: unknown): value is StoredMedia {
  return (
    value instanceof Object &&
    "format" in value &&
    value.format === "nook.media.bytes.v1" &&
    "bytes" in value &&
    value.bytes instanceof ArrayBuffer &&
    "mime" in value &&
    Object.prototype.toString.call(value.mime) === "[object String]"
  );
}

// Fallback only: never let a cache hide failed writes or resurrect deleted bytes.
const memory = new Map<string, Blob>();
const idbAvailable = () => typeof indexedDB !== "undefined";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexedDB open failed"));
  });
}

/** Resolve only on commit, including reads. Abort and synchronous errors close the handle. */
async function transact<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => () => T,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      let result: () => T;
      tx.oncomplete = () => {
        try {
          resolve(result());
        } catch (error) {
          reject(error);
        }
      };
      tx.onabort = () => reject(tx.error ?? new Error("indexedDB transaction aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("indexedDB transaction failed"));
      try {
        result = run(tx.objectStore(STORE));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}

export async function putGuestBlobs(entries: Array<{ id: string; blob: Blob }>): Promise<void> {
  if (!entries.length) return;
  if (!idbAvailable()) {
    for (const { id, blob } of entries) memory.set(id, blob);
    return;
  }
  // Prepare before opening the transaction: awaiting Blob reads inside it lets
  // IndexedDB auto-commit. Sequential reads avoid parallel conversion peaks;
  // one exact byte buffer per input is retained, with no base64/string expansion.
  // Board import and ingest enforce their existing file/count/byte limits.
  const prepared: Array<{ id: string; value: StoredMedia }> = [];
  for (const { id, blob } of entries) {
    prepared.push({
      id,
      value: { format: "nook.media.bytes.v1", bytes: await blob.arrayBuffer(), mime: blob.type },
    });
  }
  await transact("readwrite", (store) => {
    for (const { id, value } of prepared) store.put(value, id);
    return () => undefined;
  });
}

export async function putGuestBlob(id: string, blob: Blob): Promise<void> {
  await putGuestBlobs([{ id, blob }]);
}

type PendingRead = {
  id: string;
  resolve: (blob: Blob | null) => void;
  reject: (error: Error) => void;
};
let pendingReads: PendingRead[] = [];

// A mounted media card has both a preview and export controls. Coalesce their
// same-turn reads, then discard the batch; subsequent reads see durable state.
export async function getGuestBlob(id: string): Promise<Blob | null> {
  if (!idbAvailable()) return memory.get(id) ?? null;
  return new Promise((resolve, reject) => {
    pendingReads.push({ id, resolve, reject });
    if (pendingReads.length !== 1) return;
    queueMicrotask(() => {
      const batch = pendingReads;
      pendingReads = [];
      void transact("readonly", (store) => {
        const requests = new Map(
          [...new Set(batch.map((entry) => entry.id))].map((key) => [key, store.get(key)]),
        );
        return () =>
          new Map(
            [...requests].map(([key, request]) => {
              const value: unknown = request.result;
              // Read old Blobs without rewriting them; decode new records at the boundary.
              const blob =
                value instanceof Blob
                  ? value
                  : isStoredMedia(value)
                    ? new Blob([value.bytes], { type: value.mime })
                    : null;
              return [key, blob];
            }),
          );
      }).then(
        (values) => {
          for (const entry of batch) entry.resolve(values.get(entry.id) ?? null);
        },
        (error) => {
          for (const entry of batch) entry.reject(error);
        },
      );
    });
  });
}

export async function deleteGuestBlob(id: string): Promise<void> {
  memory.delete(id);
  if (!idbAvailable()) return;
  await transact("readwrite", (store) => {
    store.delete(id);
    return () => undefined;
  });
}

export async function clearGuestBlobs(): Promise<void> {
  memory.clear();
  if (!idbAvailable()) return;
  await transact("readwrite", (store) => {
    store.clear();
    return () => undefined;
  });
}

export async function hasGuestBlobs(): Promise<boolean> {
  if (!idbAvailable()) return memory.size > 0;
  return transact("readonly", (store) => {
    const request = store.getAllKeys(undefined, 1);
    return () => request.result.length > 0;
  });
}

export async function listGuestBlobIds(): Promise<string[]> {
  if (!idbAvailable()) return Array.from(memory.keys());
  return transact("readonly", (store) => {
    const request = store.getAllKeys();
    return () => request.result.map(String);
  });
}
