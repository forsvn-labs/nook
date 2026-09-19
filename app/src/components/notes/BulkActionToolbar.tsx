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
}

// Phase 1.6: Split into outer gate + inner content to avoid hooks when hidden
export function BulkActionToolbar({ notes, onGroup, onUngroup }: BulkActionToolbarProps) {
  const count = useUIStore(state => state.selectedNoteIds.size);
  if (count === 0) return null;
  return <BulkActionToolbarContent notes={notes} selectedCount={count} onGroup={onGroup} onUngroup={onUngroup} />;
}

function BulkActionToolbarContent({ notes, selectedCount, onGroup, onUngroup }: BulkActionToolbarProps & { selectedCount: number }) {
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

  return (
    <div className="absolute bottom-20 inset-x-0 z-40 flex justify-center pointer-events-none px-3 sm:bottom-6 sm:px-0">
      <div className={cn(
        "flex items-center gap-1.5 sm:gap-3 px-3 sm:px-6 py-2.5 sm:py-3 rounded-[var(--radius)] shadow-[var(--shadow-sticky)] border-2 border-border pointer-events-auto bulk-toolbar-enter",
        "bg-card"
      )}>
        <span className="text-xs sm:text-sm font-medium text-foreground pr-2 border-r border-border whitespace-nowrap">
          {selectedCount} selected
        </span>

        {selectedCount < totalCount && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => selectAllNotes(notes.map(n => n._id))}
            className="gap-1 px-2 sm:px-3 text-xs sm:text-sm"
          >
            <IconSelectAll className="w-4 h-4" />
            <span className="hidden sm:inline">select all</span>
          </Button>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={clearSelection}
          className="gap-1 px-2 sm:px-3 text-xs sm:text-sm"
          aria-label="Deselect all"
        >
          <IconX className="w-4 h-4" />
          <span className="hidden sm:inline">deselect</span>
        </Button>

        <div className="w-[1.5px] h-5 bg-border" />

        <Button
          variant="outline"
          size="sm"
          onClick={handleCopy}
          className="gap-1 px-2 sm:px-3 text-xs sm:text-sm"
        >
          <IconCopy className="w-4 h-4" />
          <span className="hidden sm:inline">copy</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={handleSave}
          className="gap-1 px-2 sm:px-3 text-xs sm:text-sm"
        >
          <IconDownload className="w-4 h-4" />
          <span className="hidden sm:inline">save</span>
        </Button>

        <div className="w-[1.5px] h-5 bg-border" />

        {onGroup && (
          <Button
            variant="outline"
            size="sm"
            onClick={onGroup}
            className="gap-1 px-2 sm:px-3 text-xs sm:text-sm"
          >
            <IconFolderPlus className="w-4 h-4" />
            <span className="hidden sm:inline">group</span>
          </Button>
        )}

        {onUngroup && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onUngroup}
            className="gap-1 px-2 sm:px-3 text-xs sm:text-sm"
          >
            ungroup
          </Button>
        )}

        <div className="w-[1.5px] h-5 bg-border" />
        <div className="relative">
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1 rounded-md px-2 text-xs font-medium hover:bg-accent hover:text-accent-foreground sm:px-3 sm:text-sm"
            onClick={() => setShowColorPicker(!showColorPicker)}
            aria-expanded={showColorPicker}
            aria-label="Change selected note colors"
          >
            <IconPalette className="w-4 h-4" />
            <span className="hidden sm:inline">color</span>
          </button>
          {showColorPicker && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setShowColorPicker(false)} />
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-40 p-2.5 rounded-[var(--radius)] bg-popover border-2 border-border shadow-lg animate-dropdown">
                <NoteColorPicker currentColor={commonNoteColor} onChange={handleBulkNoteColor} size="md" />
              </div>
            </>
          )}
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={handleTrash}
          className="gap-1 px-2 sm:px-3 text-xs sm:text-sm text-destructive hover:text-destructive hover:bg-muted"
        >
          <IconTrash className="w-4 h-4" />
            <span className="hidden sm:inline">delete</span>
        </Button>
      </div>
    </div>
  );
}
