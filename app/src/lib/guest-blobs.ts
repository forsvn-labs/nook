const DB_NAME = "nook-guest-blobs";
const STORE = "blobs";
const DB_VERSION = 1;

const memory = new Map<string, Blob>();

function idbAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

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

export async function putGuestBlob(id: string, blob: Blob): Promise<void> {
  memory.set(id, blob);
  if (!idbAvailable()) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("indexedDB put failed"));
  });
  db.close();
}

export async function getGuestBlob(id: string): Promise<Blob | null> {
  const cached = memory.get(id);
  if (cached) return cached;
  if (!idbAvailable()) return null;
  const db = await openDb();
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(id);
    request.onsuccess = () => {
      const value = request.result;
      resolve(value instanceof Blob ? value : null);
    };
    request.onerror = () => reject(request.error ?? new Error("indexedDB get failed"));
  });
  db.close();
  if (blob) memory.set(id, blob);
  return blob;
}

export async function deleteGuestBlob(id: string): Promise<void> {
  memory.delete(id);
  if (!idbAvailable()) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("indexedDB delete failed"));
  });
  db.close();
}

export async function clearGuestBlobs(): Promise<void> {
  memory.clear();
  if (!idbAvailable()) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("indexedDB clear failed"));
  });
  db.close();
}

export async function listGuestBlobIds(): Promise<string[]> {
  if (memory.size > 0 && !idbAvailable()) return Array.from(memory.keys());
  if (!idbAvailable()) return Array.from(memory.keys());
  const db = await openDb();
  const ids = await new Promise<string[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAllKeys();
    request.onsuccess = () => {
      const keys = request.result;
      resolve(keys.map((key) => String(key)));
    };
    request.onerror = () => reject(request.error ?? new Error("indexedDB keys failed"));
  });
  db.close();
  return ids;
}
