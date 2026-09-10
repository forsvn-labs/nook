import React, { useEffect, useRef, useState } from 'react';
import type { NoteColor } from '@/lib/constants';
import { NOTE_COLORS } from '@/lib/constants';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { IconChevronDown } from '@tabler/icons-react';
import {
  ColorSwatchButton,
  SwatchDot,
  FLOATING_SURFACE_CLASS,
  floatingSurfaceProps,
} from './editor-surfaces';

interface NoteColorPickerProps {
  currentColor: NoteColor;
  onChange: (color: NoteColor) => void;
  size?: 'sm' | 'md';
}

export const NoteColorPicker = React.memo(function NoteColorPicker({ currentColor, onChange, size = 'sm' }: NoteColorPickerProps) {
  const dotSize = size === 'sm' ? 'h-5 w-5 transition-transform hover:scale-110' : 'h-6 w-6 transition-transform hover:scale-110';

  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Note color">
      {NOTE_COLORS.map(({ name, label }) => (
        <ColorSwatchButton
          key={name}
          color={name}
          label={label}
          selected={currentColor === name}
          dotClassName={dotSize}
          onSelect={onChange}
        />
      ))}
    </div>
  );
});

interface NoteColorMenuProps {
  currentColor: NoteColor;
  onChange: (color: NoteColor) => void;
  onClosed?: () => void;
}

export const NoteColorMenu = React.memo(function NoteColorMenu({
  currentColor,
  onChange,
  onClosed,
}: NoteColorMenuProps) {
  const [open, setOpen] = useState(false);
  const wasOpenRef = useRef(false);
  const onClosedRef = useRef(onClosed);

  onClosedRef.current = onClosed;

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    onClosedRef.current?.();
  }, [open]);

  const current = NOTE_COLORS.find(({ name }) => name === currentColor) ?? NOTE_COLORS[0];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="default"
          className="h-11 shrink-0 gap-2 bg-card px-3 text-sm shadow-xs hover:translate-x-0 hover:translate-y-0"
          aria-label={`Note color: ${current.label}`}
        >
          <SwatchDot color={current.name} className="h-5 w-5" />
          <span className="hidden sm:inline">{current.label}</span>
          <IconChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={6}
        {...floatingSurfaceProps}
        className={`${FLOATING_SURFACE_CLASS} w-[228px] p-3`}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onClick={(event) => event.stopPropagation()}
      >
        <DropdownMenuLabel className="px-1 pb-2 pt-0 text-xs font-medium text-muted-foreground">
          Note color
        </DropdownMenuLabel>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Choose note color">
          {NOTE_COLORS.map(({ name, label }) => (
            <ColorSwatchButton
              key={name}
              color={name}
              label={label}
              selected={currentColor === name}
              dotClassName="h-7 w-7"
              onSelect={(color) => {
                onChange(color);
                setOpen(false);
              }}
            />
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
