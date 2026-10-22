import { addToast, removeToast } from "./toast-store";

const pending = new Map<string, () => string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;
let warningId: string | null = null;

/** Keep the latest immutable snapshot per key until the write actually succeeds. */
export function flushStorageWrites(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  for (const [key, serialize] of pending) {
    try {
      localStorage.setItem(key, serialize());
      pending.delete(key);
    } catch {
      if (!warningId) warningId = addToast({
        title: "Changes couldn't be saved on this device",
        description: "Download this nook to keep a copy. Free some browser storage, then try again.",
        variant: "warning",
        duration: 0,
        action: { label: "Try again", onClick: flushStorageWrites },
      });
    }
  }
  if (pending.size === 0 && warningId) {
    removeToast(warningId);
    warningId = null;
  }
}

export function scheduleStorageWrite(key: string, serialize: () => string, delay: number): void {
  pending.set(key, serialize);
  if (!listening && typeof window !== "undefined") {
    listening = true;
    window.addEventListener("pagehide", flushStorageWrites);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flushStorageWrites();
    });
  }
  if (timer) clearTimeout(timer);
  timer = setTimeout(flushStorageWrites, delay);
}

export function cancelStorageWrite(key: string): void {
  pending.delete(key);
}
