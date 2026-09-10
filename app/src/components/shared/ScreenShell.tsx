import React from 'react';
import { cn } from '@/lib/utils';

interface ScreenShellProps {
  /** Optional top strip content (logo, navigation, board name). */
  header?: React.ReactNode;
  /** Extra classes applied to the <main> element. */
  mainClassName?: string;
  /** Extra classes for the outer wrapper. */
  className?: string;
  children: React.ReactNode;
}

/**
 * Page-level frame used by non-canvas screens (landing, boards list, auth,
 * legal and other simple pages. Cream page fill with a hairline-bordered top
 * strip slot above the main slot.
 */
export function ScreenShell({ header, children, className, mainClassName }: ScreenShellProps) {
  return (
    <div className={cn('min-h-dvh bg-background text-foreground flex flex-col', className)}>
      {header !== undefined && (
        <header className="w-full border-b-2 border-border bg-background">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
            {header}
          </div>
        </header>
      )}
      <main className={cn('flex-1 w-full', mainClassName)}>{children}</main>
    </div>
  );
}
