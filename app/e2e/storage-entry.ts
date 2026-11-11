// Test-only entry, bundled by the fixture server. Never included in dist.
export { useGuestStore, readGuestNotes, clearGuestNotes, GUEST_STORAGE_KEY } from '../src/lib/guest-store';
export { useGroupStore, readGroups } from '../src/lib/group-store';
export { useCanvasStore, getLiveViewport } from '../src/lib/canvas-store';
export { flushStorageWrites } from '../src/lib/pending-storage';
