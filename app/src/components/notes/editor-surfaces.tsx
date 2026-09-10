import React from 'react';
import { IconDots } from '@tabler/icons-react';
import type { NoteColor } from '@/lib/constants';
import { FLOATING_SURFACE_ATTR } from '@/lib/note-editor-policy';
import { cn } from '@/lib/utils';

export const floatingSurfaceProps = {
  [FLOATING_SURFACE_ATTR]: '',
} as const satisfies Record<typeof FLOATING_SURFACE_ATTR, string>;

export const FLOATING_SURFACE_CLASS =
  'z-[600] rounded-[var(--radius)] border-2 border-border shadow-lg';

export const FLAT_BUTTON_CHROME =
  'shadow-none hover:translate-x-0 hover:translate-y-0 hover:shadow-none';

export const MUTED_BUTTON_CHROME = 'text-muted-foreground hover:text-foreground';

export const MENU_TRIGGER_ACTIVE =
  'bg-primary text-primary-foreground hover:bg-[var(--yellow-500)] hover:text-primary-foreground';

export const EDITOR_ICON_PROPS = {
  className: 'h-[18px] w-[18px]',
  strokeWidth: 2.25,
} as const;

export function MoreFormattingMark() {
  return <IconDots {...EDITOR_ICON_PROPS} aria-hidden />;
}

export function SwatchDot({ color, className }: { color: NoteColor; className?: string }) {
  return (
    <span
      className={cn('rounded-full border-[1.5px] border-foreground', className)}
      style={{ backgroundColor: `var(--note-swatch-${color})` }}
      aria-hidden
    />
  );
}

interface ColorSwatchButtonProps {
  color: NoteColor;
  label: string;
  selected: boolean;
  dotClassName?: string;
  onSelect: (color: NoteColor) => void;
}

export function ColorSwatchButton({
  color,
  label,
  selected,
  dotClassName,
  onSelect,
}: ColorSwatchButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'note-color-option flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md',
        'transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover',
        selected && 'bg-muted',
      )}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(color);
      }}
      aria-label={`${label} note color`}
      aria-pressed={selected}
      title={label}
    >
      <SwatchDot
        color={color}
        className={cn(dotClassName, selected && 'ring-2 ring-ring ring-offset-2 ring-offset-popover')}
      />
    </button>
  );
}
