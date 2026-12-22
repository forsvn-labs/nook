import type { ReactNode } from "react";
import { IconCheck, IconTrash } from "@tabler/icons-react";
import type { NoteData } from "@/lib/note-context";
import { useUIStore } from "@/lib/store";
import { relativeTime } from "@/lib/utils";
import { CardExportActions } from "./CardExportActions";

/**
 * Tools that float above a card. The bottom padding bridges the gap to the
 * card, so the pointer can travel between them without losing hover.
 */
export function CardToolbar({
  note,
  isSelected,
  onTrash,
  noun = "card",
  trashLabel = "Remove card",
  children,
}: {
  note: NoteData;
  isSelected: boolean;
  onTrash: (id: string) => void;
  noun?: "card" | "note";
  trashLabel?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className="card-chrome card-toolbar"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <span className="card-time mr-auto">{relativeTime(note._creationTime)}</span>
      <CardExportActions note={note} labeled={false} />
      {children}
      <button
        type="button"
        className="notebook-tool"
        onClick={(event) => {
          useUIStore.getState().toggleNoteSelection(note._id);
          // The toolbar hides for a selected card. Leave focus on the card.
          event.currentTarget
            .closest("[data-note-id]")
            ?.querySelector<HTMLElement>("[tabindex]")
            ?.focus({ preventScroll: true });
        }}
        aria-label={`${isSelected ? "Deselect" : "Select"} ${noun}`}
        aria-pressed={isSelected}
      >
        <IconCheck className="h-3.5 w-3.5" strokeWidth={isSelected ? 3 : 2} />
      </button>
      <button
        type="button"
        className="notebook-tool hover:text-destructive"
        onClick={() => onTrash(note._id)}
        aria-label={trashLabel}
      >
        <IconTrash className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
