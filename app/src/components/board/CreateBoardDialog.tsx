import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { DialogShell } from '../shared/DialogShell';

interface CreateBoardDialogProps {
  open: boolean;
  value: string;
  onChange: (value: string) => void;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function CreateBoardDialog({
  open,
  value,
  onChange,
  onConfirm,
  onCancel,
}: CreateBoardDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setIsSubmitting(false);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [open]);

  if (!open) return null;

  const canCreate = value.trim().length > 0;
  const confirm = async () => {
    if (!canCreate || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DialogShell onClose={onCancel} ariaLabel="Create a new board">
      <Card raised className="shadow-xl">
        <CardHeader>
          <CardTitle>start a new board</CardTitle>
          <CardDescription>
            give it a short name. you can rename it later.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="new-board-name">board name</Label>
            <Input
              ref={inputRef}
              id="new-board-name"
              type="text"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && canCreate) void confirm();
              }}
              placeholder="e.g. sprint planning, ideas, research"
              maxLength={40}
              name="board-name"
            />
            {value.length > 30 && (
              <p className="text-xs text-muted-foreground text-right mt-1 tabular-nums">
                {value.length}/40
              </p>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="ghost" onClick={onCancel} className="min-w-[5rem]">
              cancel
            </Button>
            <Button onClick={() => void confirm()} disabled={!canCreate || isSubmitting} className="min-w-[7rem]">
              {isSubmitting ? 'creating…' : 'create board'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </DialogShell>
  );
}
