import { useState } from "react";
import { IconCheck, IconCopy, IconDownload } from "@tabler/icons-react";
import type { NoteData } from "@/lib/note-context";
import { CardMedia } from "./CardMedia";
import {
  copyCardToClipboard,
  resolveCardBlob,
  saveCardToFile,
} from "@/lib/card-export";
import { addToast } from "@/lib/toast-store";
import { cn } from "@/lib/utils";

export function CardExportActions({
  note,
  className,
}: {
  note: NoteData;
  className?: string;
}) {
  return (
    <CardMedia noteId={note._id} storageId={note.storageId}>
      {(src) => <ExportButtons note={note} src={src} className={className} />}
    </CardMedia>
  );
}

function ExportButtons({
  note,
  src,
  className,
}: {
  note: NoteData;
  src: string | null;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const runCopy = async () => {
    const blob = await resolveCardBlob(note, src);
    const ok = await copyCardToClipboard(note, blob);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      addToast({ title: "copied", variant: "success" });
      return;
    }
    addToast({ title: "couldn't copy just now", variant: "warning" });
  };

  const runSave = async () => {
    const blob = await resolveCardBlob(note, src);
    if (saveCardToFile(note, blob)) {
      addToast({ title: "saved", variant: "success" });
      return;
    }
    addToast({
      title: "nothing to save yet",
      description: "the file is still settling on this card.",
      variant: "warning",
    });
  };

  return (
    <div
      className={cn("flex items-center gap-0.5", className)}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="note-action inline-flex items-center justify-center rounded-md border-[1.5px] border-border bg-card text-muted-foreground hover:text-foreground"
        onClick={() => void runCopy()}
        aria-label="Copy card"
      >
        {copied ? <IconCheck className="h-3.5 w-3.5" /> : <IconCopy className="h-3.5 w-3.5" />}
      </button>
      <button
        type="button"
        className="note-action inline-flex items-center justify-center rounded-md border-[1.5px] border-border bg-card text-muted-foreground hover:text-foreground"
        onClick={() => void runSave()}
        aria-label="Save card as a file"
      >
        <IconDownload className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
