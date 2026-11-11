import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import { IDBFactory, IDBDatabase, IDBObjectStore } from 'fake-indexeddb';
import { getGuestBlob, putGuestBlob, listGuestBlobIds, deleteGuestBlob } from '../lib/guest-blobs';
import { persistImportedBlobs } from '../lib/board-pack';

const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
beforeEach(() => Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() }));
afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'indexedDB', original);
  else delete globalThis.indexedDB;
});
const entries = () => Array.from({ length: 50 }, (_, i) => ({ id: `batch-${i}`, blob: new Blob([`bytes-${i}`]) }));

test('a 50-file import uses one open and one atomic write transaction', async () => {
  const open = spyOn(indexedDB, 'open');
  const transaction = spyOn(IDBDatabase.prototype, 'transaction');
  try {
    await persistImportedBlobs(entries());
    expect(open).toHaveBeenCalledTimes(1);
    expect(transaction.mock.calls.filter(call => call[1] === 'readwrite')).toHaveLength(1);
    expect(await listGuestBlobIds()).toHaveLength(50);
  } finally { open.mockRestore(); transaction.mockRestore(); }
});

test('a failed write cannot be read from a false-success memory cache', async () => {
  const open = spyOn(indexedDB, 'open').mockImplementation(() => { throw new Error('Unavailable'); });
  try { await expect(putGuestBlob('failed', new Blob(['secret']))).rejects.toThrow('Unavailable'); }
  finally { open.mockRestore(); }
  expect(await getGuestBlob('failed')).toBeNull();
});

test('a synchronous write failure rolls back the whole import, closes, and allows retry', async () => {
  const putOriginal = IDBObjectStore.prototype.put;
  let writes = 0;
  const put = spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
    if (++writes === 2) throw new DOMException('Full', 'QuotaExceededError');
    return putOriginal.call(this, value, key);
  });
  const close = spyOn(IDBDatabase.prototype, 'close');
  try {
    await expect(persistImportedBlobs(entries())).rejects.toThrow();
    expect(close).toHaveBeenCalled();
  } finally { put.mockRestore(); close.mockRestore(); }
  expect(await listGuestBlobIds()).toEqual([]);
  await persistImportedBlobs(entries());
  expect(await listGuestBlobIds()).toHaveLength(50);
});

test('an explicit transaction abort rejects instead of leaving the operation pending', async () => {
  const putOriginal = IDBObjectStore.prototype.put;
  const put = spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
    const request = putOriginal.call(this, value, key);
    this.transaction.abort();
    return request;
  });
  try {
    const result = await Promise.race([
      putGuestBlob('abort', new Blob(['bytes'])).then(() => 'resolved', () => 'rejected'),
      new Promise(resolve => setTimeout(() => resolve('pending'), 100)),
    ]);
    expect(result).toBe('rejected');
  } finally { put.mockRestore(); }
  expect(await getGuestBlob('abort')).toBeNull();
});

test('simultaneous card previews share one read transaction without caching deleted bytes', async () => {
  await persistImportedBlobs(entries());
  const open = spyOn(indexedDB, 'open');
  try {
    const blobs = await Promise.all(entries().flatMap(({ id }) => [getGuestBlob(id), getGuestBlob(id)]));
    expect(blobs).toHaveLength(100);
    expect(await blobs[0]?.text()).toBe('bytes-0');
    expect(await blobs[99]?.text()).toBe('bytes-49');
    expect(open).toHaveBeenCalledTimes(1);
  } finally { open.mockRestore(); }
  await deleteGuestBlob('batch-0');
  expect(await getGuestBlob('batch-0')).toBeNull();
  await putGuestBlob('batch-0', new Blob(['replacement']));
  expect(await (await getGuestBlob('batch-0'))?.text()).toBe('replacement');
});

test('export reads a full media board in one transaction', async () => {
  const { buildBoardPack } = await import('../lib/board-pack');
  await persistImportedBlobs(entries());
  const reader = Object.getOwnPropertyDescriptor(globalThis, 'FileReader');
  Object.defineProperty(globalThis, 'FileReader', { configurable: true, value: class {
    result = 'data:application/octet-stream;base64,Ynl0ZXM=';
    onload?: () => void;
    readAsDataURL() { queueMicrotask(() => this.onload?.()); }
  } });
  const open = spyOn(indexedDB, 'open');
  try {
    const notes = entries().map(({ id }) => ({ _id: id, _creationTime: 1, userId: 'guest', boardId: 'guest-board', title: id, color: 'yellow', x: 0, y: 0, width: 240, height: 240, zIndex: 1, trashed: false, kind: 'document' as const }));
    const pack = await buildBoardPack({ name: 'Media', notes, groups: [], viewport: { panX: 0, panY: 0, zoom: 1 } });
    expect(pack.notes).toHaveLength(50);
    expect(open).toHaveBeenCalledTimes(1);
  } finally {
    open.mockRestore();
    if (reader) Object.defineProperty(globalThis, 'FileReader', reader);
    else Reflect.deleteProperty(globalThis, 'FileReader');
  }
});
