import { useRef, useEffect, useCallback } from 'react';

export function useDebounceTimer() {
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const set = useCallback((fn: () => void, delay: number) => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(fn, delay);
  }, []);

  const clear = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
  }, []);

  useEffect(() => clear, [clear]);

  return { set, clear };
}
