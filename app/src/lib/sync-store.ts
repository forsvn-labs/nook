import { create } from 'zustand';
import { addToast, removeToast } from './toast-store';

interface SyncState {
  online: boolean;
  pending: number;
  setOnline: (online: boolean) => void;
  beginSync: () => void;
  endSync: () => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  pending: 0,
  setOnline: (online) =>
    set((s) => (s.online === online ? s : { online })),
  beginSync: () => set((s) => ({ pending: s.pending + 1 })),
  endSync: () => set((s) => ({ pending: Math.max(0, s.pending - 1) })),
}));

export type PublicSyncState = 'synced' | 'saving' | 'offline';

export function useSyncState(): PublicSyncState {
  return useSyncStore((s) => {
    if (!s.online) return 'offline';
    if (s.pending > 0) return 'saving';
    return 'synced';
  });
}

let listenersBound = false;
let persistentTimer: ReturnType<typeof setTimeout> | null = null;
let persistentToastId: string | null = null;
const PERSISTENT_LOSS_MS = 30_000;

export function initSyncStore() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;

  const handleOnline = () => {
    useSyncStore.getState().setOnline(true);
    if (persistentToastId) {
      removeToast(persistentToastId);
      persistentToastId = null;
    }
    if (persistentTimer) {
      clearTimeout(persistentTimer);
      persistentTimer = null;
    }
  };

  const handleOffline = () => {
    useSyncStore.getState().setOnline(false);
    if (persistentTimer) clearTimeout(persistentTimer);
    persistentTimer = setTimeout(() => {
      if (!useSyncStore.getState().online) {
        persistentToastId = addToast({
          title: "still offline.",
          description: "we'll keep trying. changes will sync when you're back.",
          variant: 'error',
          duration: 0,
        });
      }
    }, PERSISTENT_LOSS_MS);
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
}

export function trackSync<T>(fn: () => Promise<T>): Promise<T> {
  useSyncStore.getState().beginSync();
  return fn().finally(() => useSyncStore.getState().endSync());
}
