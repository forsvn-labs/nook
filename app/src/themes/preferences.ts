const key = (board: string) => `nook.theme.${board}`;
const temporary = new Map<string, string | undefined>();
const listeners = new Set<() => void>();

export function readChoice(board: string) {
  if (temporary.has(board)) return temporary.get(board);
  try {
    return localStorage.getItem(key(board)) ?? undefined;
  } catch {
    return undefined;
  }
}

export function saveChoice(board: string, id: string | undefined) {
  try {
    if (id) localStorage.setItem(key(board), id);
    else localStorage.removeItem(key(board));
    temporary.delete(board);
  } catch {
    temporary.set(board, id);
  }
  for (const notify of listeners) notify();
}

export function subscribeChoice(notify: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith("nook.theme.")) notify();
  };
  listeners.add(notify);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", onStorage);
  };
}

// A browser is asked to pick a look once, on its first board visit.
export const askedKey = "nook.theme.asked";
let askedThisTab = false;

export function readAsked() {
  if (askedThisTab) return true;
  try {
    return localStorage.getItem(askedKey) === "1";
  } catch {
    return false;
  }
}

export function markAsked(asked = true) {
  askedThisTab = asked;
  if (!asked) return;
  try {
    localStorage.setItem(askedKey, "1");
  } catch {
    // Restricted storage: the tab still remembers the answer.
  }
}

export function shouldAsk(asked: boolean, choice: string | undefined) {
  return !asked && choice === undefined;
}
