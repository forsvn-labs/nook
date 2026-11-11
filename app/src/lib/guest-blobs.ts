const DB_NAME = "nook-guest-blobs";
const STORE = "blobs";
const DB_VERSION = 1;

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
async function transact<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => () => T): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      let result: () => T;
      tx.oncomplete = () => resolve(result());
      tx.onabort = () => reject(tx.error ?? new Error("indexedDB transaction aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("indexedDB transaction failed"));
      try { result = run(tx.objectStore(STORE)); }
      catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally { db.close(); }
}

export async function putGuestBlobs(entries: Array<{ id: string; blob: Blob }>): Promise<void> {
  if (!entries.length) return;
  if (!idbAvailable()) {
    for (const { id, blob } of entries) memory.set(id, blob);
    return;
  }
  await transact("readwrite", store => {
    for (const { id, blob } of entries) store.put(blob, id);
    return () => undefined;
  });
}

export async function putGuestBlob(id: string, blob: Blob): Promise<void> {
  await putGuestBlobs([{ id, blob }]);
}

type PendingRead = { id: string; resolve: (blob: Blob | null) => void; reject: (error: Error) => void };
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
      void transact("readonly", store => {
        const requests = new Map([...new Set(batch.map(entry => entry.id))].map(key => [key, store.get(key)]));
        return () => new Map([...requests].map(([key, request]) => [key, request.result instanceof Blob ? request.result : null]));
      }).then(values => {
        for (const entry of batch) entry.resolve(values.get(entry.id) ?? null);
      }, error => {
        for (const entry of batch) entry.reject(error);
      });
    });
  });
}

export async function deleteGuestBlob(id: string): Promise<void> {
  memory.delete(id);
  if (!idbAvailable()) return;
  await transact("readwrite", store => {
    store.delete(id);
    return () => undefined;
  });
}

export async function clearGuestBlobs(): Promise<void> {
  memory.clear();
  if (!idbAvailable()) return;
  await transact("readwrite", store => {
    store.clear();
    return () => undefined;
  });
}

export async function listGuestBlobIds(): Promise<string[]> {
  if (!idbAvailable()) return Array.from(memory.keys());
  return transact("readonly", store => {
    const request = store.getAllKeys();
    return () => request.result.map(String);
  });
}
