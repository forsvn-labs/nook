import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DialogShell } from './DialogShell';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'default' | 'destructive';
  icon?: React.ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  tone = 'default',
  icon,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  const isDestructive = tone === 'destructive';

  return (
    <DialogShell onClose={onCancel} ariaLabel={title}>
      <Card raised className="shadow-xl">
        <CardHeader>
          <div className="flex items-start gap-3 pr-8">
            {icon && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 border-border bg-background text-foreground">
                {icon}
              </div>
            )}
            <div className="flex flex-col gap-1">
              <CardTitle>{title}</CardTitle>
              {description && <CardDescription>{description}</CardDescription>}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="ghost" onClick={onCancel} className="min-w-[5rem]">
              {cancelText}
            </Button>
            <Button variant={isDestructive ? 'destructive' : 'default'} onClick={onConfirm} className="min-w-[5rem]">
              {confirmText}
            </Button>
          </div>
        </CardContent>
      </Card>
    </DialogShell>
  );
}
