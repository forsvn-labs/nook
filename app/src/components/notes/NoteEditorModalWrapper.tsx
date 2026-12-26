import { lazyDialog } from "../shared/lazyDialog";
import { useMemo, useCallback, useEffect } from "react";
import { IconLoader2 } from "@tabler/icons-react";
import { useUIStore } from "@/lib/store";
import { noteKind, useNoteContext } from "@/lib/note-context";

const NoteEditorModal = lazyDialog(
  () => import("./NoteEditorModal").then((m) => m.NoteEditorModal),
  "Couldn't load the note editor",
  ({ onClose }) => onClose(),
  <EditorSpinner />,
);

function EditorSpinner() {
  return (
    <div
      className="scrim fixed inset-0 z-50 flex items-center justify-center bg-[var(--scrim)]"
      role="status"
      aria-label="Opening note editor"
    >
      <div className="flex items-center gap-3 rounded-xl bg-card p-8 shadow-xl">
        <IconLoader2 className="h-5 w-5 animate-spin" />
        <span className="text-sm text-muted-foreground">Loading editor...</span>
      </div>
    </div>
  );
}

export function NoteEditorModalWrapper() {
  const editingNoteId = useUIStore((state) => state.editingNoteId);
  const setEditingNoteId = useUIStore((state) => state.setEditingNoteId);
  const { notes } = useNoteContext();
  const editingNote = useMemo(
    () => (editingNoteId ? notes?.find((n) => n._id === editingNoteId) : undefined),
    [editingNoteId, notes],
  );
  const handleClose = useCallback(() => setEditingNoteId(null), [setEditingNoteId]);
  useEffect(() => {
    if (editingNote && noteKind(editingNote) !== "note") {
      setEditingNoteId(null);
    }
  }, [editingNote, setEditingNoteId]);
  if (!editingNote || noteKind(editingNote) !== "note") return null;
  return <NoteEditorModal note={editingNote} isOpen onClose={handleClose} />;
}
