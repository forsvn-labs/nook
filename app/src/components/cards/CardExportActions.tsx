import { useState } from "react";
import { IconCheck, IconCopy, IconDownload } from "@tabler/icons-react";
import { noteKind, type NoteData } from "@/lib/note-context";
import { CardMedia } from "./CardMedia";
import { copyCardToClipboard, resolveCardBlob, saveCardToFile } from "@/lib/card-export";
import { addToast } from "@/lib/toast-store";
import { cn } from "@/lib/utils";

export function CardExportActions({
  note,
  className,
  labeled = true,
}: {
  note: NoteData;
  className?: string;
  labeled?: boolean;
}) {
  const buttons = (src: string | null) => (
    <ExportButtons note={note} src={src} className={className} labeled={labeled} />
  );
  const kind = noteKind(note);
  // resolveCardBlob looks up the guest original when Copy or Save is pressed.
  if (!note.storageId && (kind === "note" || kind === "link" || kind === "data")) {
    return buttons(null);
  }

  return (
    <CardMedia noteId={note._id} storageId={note.storageId}>
      {buttons}
    </CardMedia>
  );
}

function ExportButtons({
  note,
  src,
  className,
  labeled,
}: {
  note: NoteData;
  src: string | null;
  className?: string;
  labeled: boolean;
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
      className={cn("flex items-center gap-1", className)}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="notebook-tool"
        onClick={() => void runCopy()}
        aria-label="Copy card"
      >
        {copied ? <IconCheck className="h-3.5 w-3.5" /> : <IconCopy className="h-3.5 w-3.5" />}
        {labeled && <span>{copied ? "copied" : "copy"}</span>}
      </button>
      <button
        type="button"
        className="notebook-tool"
        onClick={() => void runSave()}
        aria-label="Save card as a file"
      >
        <IconDownload className="h-3.5 w-3.5" />
        {labeled && <span>save</span>}
      </button>
    </div>
  );
}
