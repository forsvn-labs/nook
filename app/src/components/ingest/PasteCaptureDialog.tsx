import { useRef } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function PasteCaptureDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (text: string) => void;
}) {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>paste it here</DialogTitle>
          <DialogDescription>
            iOS and Android put their own paste confirmation in front of the clipboard. Long-press the box if you need to.
          </DialogDescription>
        </DialogHeader>
        <label className="sr-only" htmlFor="manual-paste">
          Paste your text here
        </label>
        <textarea
          id="manual-paste"
          ref={areaRef}
          data-paste-capture="true"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Long-press here and choose Paste"
          className="mt-3 h-28 w-full rounded-md border-2 border-input-border bg-input p-3 font-[family-name:var(--font-mono)] text-base"
        />
        <Button
          className="mt-4 w-full"
          onClick={() => onSubmit(areaRef.current?.value ?? "")}
        >
          Turn this into a card
        </Button>
      </DialogContent>
    </Dialog>
  );
}
