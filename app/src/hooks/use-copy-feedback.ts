import { useState, useCallback, useRef, useEffect } from 'react';

export function useCopyFeedback(delayMs = 1500) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copy = useCallback((text: string) => {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard) {
        console.warn('Clipboard API not available');
        return;
      }
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setCopied(false), delayMs);
      }).catch((err) => { console.warn('Clipboard write failed:', err); });
    } catch (err) {
      console.warn('Clipboard access denied:', err);
    }
  }, [delayMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { copied, copy };
}
