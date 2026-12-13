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
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}
