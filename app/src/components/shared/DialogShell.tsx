import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { IconX } from '@tabler/icons-react';
import { cn } from '@/lib/utils';

type Placement = 'center' | 'bottom-sheet';

interface DialogShellProps {
  onClose: () => void;
  children: React.ReactNode;
  /** Tailwind max-w utility. Defaults to ~420px. */
  maxWidth?: string;
  /** Hide the ✕ close button. Esc + scrim click still close. */
  hideClose?: boolean;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  /** `bottom-sheet` slides from the bottom with a softer scrim. */
  placement?: Placement;
}

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export function DialogShell({
  onClose,
  children,
  maxWidth = 'max-w-[420px]',
  hideClose = false,
  ariaLabel,
  ariaLabelledBy,
  placement = 'center',
}: DialogShellProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusTo = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    returnFocusTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    if (panel) {
      const first = panel.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? panel).focus({ preventScroll: true });
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
        ).filter((el) => !el.hasAttribute('disabled'));
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      const target = returnFocusTo.current;
      if (target && document.contains(target)) {
        target.focus({ preventScroll: true });
      }
    };
  }, []);

  const isBottomSheet = placement === 'bottom-sheet';

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[500] flex p-4',
        isBottomSheet
          ? 'items-end justify-center bg-[oklch(0.14_0.008_60/0.6)]'
          : 'items-center justify-center bg-[oklch(0.14_0.008_60/0.85)]',
        'motion-safe:animate-backdrop-enter',
      )}
      onClick={() => onCloseRef.current()}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
        className={cn(
          'relative w-full outline-none motion-safe:animate-modal-enter',
          isBottomSheet ? 'max-w-2xl mb-0' : maxWidth,
        )}
        onClick={(event) => event.stopPropagation()}
      >
        {!hideClose && (
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label="Close dialog"
            className={cn(
              'absolute top-3 right-3 z-10 inline-flex h-9 w-9 items-center justify-center',
              'rounded-md border-2 border-border bg-card text-muted-foreground shadow-xs',
              'transition-[background-color,box-shadow,transform] duration-150 ease-out',
              'hover:bg-muted hover:text-foreground',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            )}
          >
            <IconX className="h-4 w-4" />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
