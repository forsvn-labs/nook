import React from 'react';
import { DialogShell } from './DialogShell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChibiTigerMark } from './ChibiTigerMark';
import { useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';

interface NudgeAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

interface ChibiTigerNudgeProps {
  open: boolean;
  ariaLabel: string;
  title: string;
  description: React.ReactNode;
  primary: NudgeAction;
  secondary?: NudgeAction;
  /** When omitted, no tiger renders (matter-of-fact gate). */
  tigerVariant?: 'default' | 'holding-notes' | 'peeking' | 'waving';
  onClose: () => void;
}

export function ChibiTigerNudge({
  open,
  ariaLabel,
  title,
  description,
  primary,
  secondary,
  tigerVariant,
  onClose,
}: ChibiTigerNudgeProps) {
  const isNarrow = useMediaQuery('(max-width: 640px)');
  if (!open) return null;
  const hasTiger = tigerVariant !== undefined;

  return (
    <DialogShell
      onClose={onClose}
      ariaLabel={ariaLabel}
      maxWidth="max-w-[420px]"
      placement={isNarrow ? 'bottom-sheet' : 'center'}
    >
      <Card raised className="shadow-xl">
        <CardHeader>
          <div className={cn('flex flex-col gap-3 pt-2 pr-6', hasTiger && 'items-center')}>
            {hasTiger && <ChibiTigerMark size={80} variant={tigerVariant} />}
            <CardTitle className={cn('text-2xl', hasTiger && 'text-center')}>
              {title}
            </CardTitle>
            <CardDescription className={cn('text-base', hasTiger && 'text-center')}>
              {description}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2">
            <Button size="default" className="w-full" onClick={primary.onClick} disabled={primary.disabled}>
              {primary.label}
            </Button>
            {secondary && (
              <Button
                size="default"
                variant="ghost"
                className="w-full"
                onClick={secondary.onClick}
                disabled={secondary.disabled}
              >
                {secondary.label}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </DialogShell>
  );
}
