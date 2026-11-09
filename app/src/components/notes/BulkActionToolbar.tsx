import { useMemo, useState } from 'react';
import type { NoteData } from '@/lib/note-context';
import { useNoteContext } from '@/lib/note-context';
import { useUIStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { IconTrash, IconX, IconSelectAll, IconPalette, IconCopy, IconDownload, IconFolderPlus } from '@tabler/icons-react';
import { cn } from '@/lib/utils';
import { NoteColorPicker } from './NoteColorPicker';
import { handleMutationError } from '@/lib/mutation-error';
import { parseNoteColor } from '@/lib/constants';
import type { NoteColor } from '@/lib/constants';
import { copyCardsToClipboard, payloadsForCards, saveCardsToFiles } from '@/lib/card-export';
import { addToast } from '@/lib/toast-store';

interface BulkActionToolbarProps {
  notes: NoteData[];
  onGroup?: () => void;
  onUngroup?: () => void;
  /** Deletes the given cards with one undo. Falls back to a direct bulk trash. */
  onDelete?: (ids: string[]) => void;
}

// Phase 1.6: Split into outer gate + inner content to avoid hooks when hidden
export function BulkActionToolbar({ notes, onGroup, onUngroup, onDelete }: BulkActionToolbarProps) {
  const count = useUIStore(state => state.selectedNoteIds.size);
  if (count === 0) return null;
  return <BulkActionToolbarContent notes={notes} selectedCount={count} onGroup={onGroup} onUngroup={onUngroup} onDelete={onDelete} />;
}

function BulkActionToolbarContent({ notes, selectedCount, onGroup, onUngroup, onDelete }: BulkActionToolbarProps & { selectedCount: number }) {
  const selectedNoteIds = useUIStore(state => state.selectedNoteIds);
  const clearSelection = useUIStore(state => state.clearSelection);
  const selectAllNotes = useUIStore(state => state.selectAllNotes);
  const { bulkTrash, bulkUpdateColor } = useNoteContext().actions;
  const [showColorPicker, setShowColorPicker] = useState(false);

  const totalCount = notes.length;
  const commonNoteColor: NoteColor = useMemo(() => {
    let first: NoteColor | null = null;
    for (const n of notes) {
      if (!selectedNoteIds.has(n._id)) continue;
      const c = parseNoteColor(n.color);
      if (first === null) { first = c; continue; }
      if (c !== first) return 'default';
    }
    return first ?? 'default';
  }, [notes, selectedNoteIds]);

  const handleTrash = () => {
    if (onDelete) {
      onDelete(Array.from(selectedNoteIds));
      return;
    }
    void bulkTrash(Array.from(selectedNoteIds)).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't delete those cards." }));
    clearSelection();
  };

  const selectedNotes = useMemo(
    () => notes.filter((note) => selectedNoteIds.has(note._id)),
    [notes, selectedNoteIds],
  );

  const handleCopy = () => {
    void payloadsForCards(selectedNotes).then((payloads) => copyCardsToClipboard(payloads)).then((ok) => {
      if (ok) addToast({ title: selectedNotes.length > 1 ? "copied cards" : "copied", variant: "success" });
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
    void bulkUpdateColor(Array.from(selectedNoteIds), color).catch((error) => handleMutationError(error instanceof Error ? error : { message: "Couldn't recolor those cards." }));
    setShowColorPicker(false);
  };

  const action = "h-9 gap-1.5 rounded-md px-2.5 text-sm";
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-[5.25rem] z-40 flex justify-center px-3 sm:top-5"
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
        <Button variant="ghost" size="sm" onClick={clearSelection} className={action} aria-label="Deselect all" title="Deselect (Esc)">
          <IconX className="h-4 w-4" aria-hidden />
        </Button>
        {selectedCount < totalCount && (
          <Button variant="ghost" size="sm" onClick={() => selectAllNotes(notes.map(n => n._id))} className={action} aria-label="Select all" title="Select all (⌘A)">
            <IconSelectAll className="h-4 w-4" aria-hidden />
            <span className="hidden md:inline">all</span>
          </Button>
        )}
        <div className="mx-1 h-5 w-[2px] shrink-0 rounded-full bg-border" aria-hidden />
        <Button variant="ghost" size="sm" onClick={handleCopy} className={action} aria-label="Copy selected cards">
          <IconCopy className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">copy</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={handleSave} className={action} aria-label="Save selected cards">
          <IconDownload className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">save</span>
        </Button>
        {onGroup && (
          <Button variant="ghost" size="sm" onClick={onGroup} className={action} aria-label="Group into a space" title="Group (⌘G)">
            <IconFolderPlus className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">group</span>
          </Button>
        )}
        {onUngroup && (
          <Button variant="ghost" size="sm" onClick={onUngroup} className={cn(action, "hidden md:inline-flex")} aria-label="Take out of space" title="Ungroup (⇧⌘G)">
            ungroup
          </Button>
        )}
        <div className="relative">
          <Button
            variant="ghost"
            size="sm"
            className={action}
            onClick={() => setShowColorPicker(!showColorPicker)}
            aria-expanded={showColorPicker}
            aria-label="Change selected note colors"
          >
            <IconPalette className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">color</span>
          </Button>
          {showColorPicker && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setShowColorPicker(false)} />
              <div className="absolute left-1/2 top-full z-40 mt-2 -translate-x-1/2 rounded-[var(--radius)] border-2 border-border bg-popover p-2.5 shadow-lg animate-dropdown">
                <NoteColorPicker currentColor={commonNoteColor} onChange={handleBulkNoteColor} size="md" />
              </div>
            </>
          )}
        </div>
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
