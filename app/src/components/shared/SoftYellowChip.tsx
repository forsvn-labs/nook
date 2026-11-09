import React from 'react';
import { cn } from '@/lib/utils';

interface SoftYellowChipProps extends React.ComponentProps<'span'> {
  asButton?: boolean;
  onClick?: () => void;
}

export function SoftYellowChip({
  className,
  children,
  asButton,
  onClick,
  ...rest
}: SoftYellowChipProps) {
  const classes = cn(
    'inline-flex items-center gap-1.5 rounded-full border-2 border-border bg-primary px-3 py-1',
    'font-[family-name:var(--font-body)] text-xs font-medium text-primary-foreground',
    'shadow-xs',
    className,
  );

  if (asButton) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          classes,
          'transition-[background-color,box-shadow,transform] duration-150 ease-out',
          'motion-safe:hover:-translate-x-px motion-safe:hover:-translate-y-px hover:shadow-sm hover:bg-[var(--yellow-500)]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        )}
      >
        {children}
      </button>
    );
  }

  return (
    <span className={classes} {...rest}>
      {children}
    </span>
  );
}
