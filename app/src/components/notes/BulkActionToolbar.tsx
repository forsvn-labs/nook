import { useMemo, useState } from "react";
import type { NoteData } from "@/lib/note-context";
import { useUIStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  IconTrash,
  IconX,
  IconSelectAll,
  IconPalette,
  IconCopy,
  IconDownload,
  IconFolderPlus,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { NoteColorPicker } from "./NoteColorPicker";
import { parseNoteColor } from "@/lib/constants";
import type { NoteColor } from "@/lib/constants";
import { copyCardsToClipboard, payloadsForCards, saveCardsToFiles } from "@/lib/card-export";
import { addToast } from "@/lib/toast-store";

interface BulkActionToolbarProps {
  notes: NoteData[];
  onGroup?: () => void;
  onUngroup?: () => void;
  /** Deletes the given cards with one undo. */
  onDelete: (ids: string[]) => void;
  onColor: (ids: string[], color: NoteColor) => void;
}

// Phase 1.6: Split into outer gate + inner content to avoid hooks when hidden
export function BulkActionToolbar({
  notes,
  onGroup,
  onUngroup,
  onDelete,
  onColor,
}: BulkActionToolbarProps) {
  const count = useUIStore((state) => state.selectedNoteIds.size);
  if (count === 0) return null;
  return (
    <BulkActionToolbarContent
      notes={notes}
      selectedCount={count}
      onGroup={onGroup}
      onUngroup={onUngroup}
      onDelete={onDelete}
      onColor={onColor}
    />
  );
}

function BulkActionToolbarContent({
  notes,
  selectedCount,
  onGroup,
  onUngroup,
  onDelete,
  onColor,
}: BulkActionToolbarProps & { selectedCount: number }) {
  const selectedNoteIds = useUIStore((state) => state.selectedNoteIds);
  const clearSelection = useUIStore((state) => state.clearSelection);
  const selectAllNotes = useUIStore((state) => state.selectAllNotes);
  const [showColorPicker, setShowColorPicker] = useState(false);

  const totalCount = notes.length;
  const commonNoteColor: NoteColor = useMemo(() => {
    let first: NoteColor | null = null;
    for (const n of notes) {
      if (!selectedNoteIds.has(n._id)) continue;
      const c = parseNoteColor(n.color);
      if (first === null) {
        first = c;
        continue;
      }
      if (c !== first) return "default";
    }
    return first ?? "default";
  }, [notes, selectedNoteIds]);

  const handleTrash = () => onDelete(Array.from(selectedNoteIds));

  const selectedNotes = useMemo(
    () => notes.filter((note) => selectedNoteIds.has(note._id)),
    [notes, selectedNoteIds],
  );

  const handleCopy = () => {
    void payloadsForCards(selectedNotes)
      .then((payloads) => copyCardsToClipboard(payloads))
      .then((ok) => {
        if (ok)
          addToast({
            title: selectedNotes.length > 1 ? "copied cards" : "copied",
            variant: "success",
          });
        else addToast({ title: "couldn't copy just now", variant: "warning" });
      });
  };

  const handleSave = () => {
    void payloadsForCards(selectedNotes).then((payloads) => {
      const saved = saveCardsToFiles(payloads);
      if (saved === 0) {
        addToast({
          title: "nothing to save yet",
          description: "a file card still needs its original bytes.",
          variant: "warning",
        });
        return;
      }
      addToast({
        title: saved === 1 ? "saved" : `saved ${saved} files`,
        variant: "success",
      });
    });
  };

  const handleBulkNoteColor = (color: NoteColor) => {
    onColor(Array.from(selectedNoteIds), color);
    setShowColorPicker(false);
  };

  const action = "h-9 gap-1.5 rounded-md px-2.5 text-sm";
  return (
    <div
      className="bulk-toolbar pointer-events-none absolute inset-x-0 z-40 flex justify-center px-3"
      data-canvas-chrome
    >
      <div
        role="toolbar"
        aria-label={`${selectedCount} selected cards`}
        className="bulk-toolbar-enter pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[var(--radius)] border-2 border-border bg-card p-1 shadow-[var(--shadow-md)]"
      >
        <span className="whitespace-nowrap px-2.5 text-sm font-medium tabular-nums text-foreground">
          {selectedCount} selected
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={clearSelection}
          className={action}
          aria-label="Deselect all"
          title="Deselect (Esc)"
        >
          <IconX className="h-4 w-4" aria-hidden />
        </Button>
        {selectedCount < totalCount && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => selectAllNotes(notes.map((n) => n._id))}
            className={action}
            aria-label="Select all"
            title="Select all (⌘A)"
          >
            <IconSelectAll className="h-4 w-4" aria-hidden />
            <span className="hidden md:inline">all</span>
          </Button>
        )}
        <div className="mx-1 h-5 w-[2px] shrink-0 rounded-full bg-border" aria-hidden />
        <Button
          variant="ghost"
          size="sm"
          onClick={handleCopy}
          className={action}
          aria-label="Copy selected cards"
        >
          <IconCopy className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">copy</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSave}
          className={action}
          aria-label="Save selected cards"
        >
          <IconDownload className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">save</span>
        </Button>
        {onGroup && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onGroup}
            className={action}
            aria-label="Group into a space"
            title="Group (⌘G)"
          >
            <IconFolderPlus className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">group</span>
          </Button>
        )}
        {onUngroup && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onUngroup}
            className={cn(action, "hidden md:inline-flex")}
            aria-label="Take out of space"
            title="Ungroup (⇧⌘G)"
          >
            ungroup
          </Button>
        )}
        <Popover open={showColorPicker} onOpenChange={setShowColorPicker}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className={action}
              aria-expanded={showColorPicker}
              aria-label="Change selected note colors"
            >
              <IconPalette className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">color</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-2.5" align="end" side="top" collisionPadding={12}>
            <NoteColorPicker
              currentColor={commonNoteColor}
              onChange={handleBulkNoteColor}
              size="md"
            />
          </PopoverContent>
        </Popover>
        <div className="mx-1 h-5 w-[2px] shrink-0 rounded-full bg-border" aria-hidden />
        <Button
          variant="ghost"
          size="sm"
          onClick={handleTrash}
          className={cn(action, "text-destructive hover:bg-muted hover:text-destructive")}
          aria-label="Delete selected cards"
          title="Delete (⌫)"
        >
          <IconTrash className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">delete</span>
        </Button>
      </div>
    </div>
  );
}
