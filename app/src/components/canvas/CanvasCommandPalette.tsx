import {
  IconClipboard,
  IconFile,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSun,
} from "@tabler/icons-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { useTheme } from "@/lib/theme";
import { useCanvasStore } from "@/lib/canvas-store";
import { useUIStore } from "@/lib/store";
import type { NoteData } from "@/lib/note-context";
import { noteKind } from "@/lib/note-context";

export interface BoardChoice {
  _id: string;
  name: string;
}

interface CanvasCommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notes: NoteData[];
  boards?: BoardChoice[];
  onAddNote: () => void;
  onPaste: () => void;
  onChooseFiles: () => void;
  onFitToScreen: () => void;
  onSwitchBoard?: (id: string) => void;
}

export function jumpToCard(note: NoteData) {
  const zoom = useCanvasStore.getState().zoom;
  const panX = -note.x + (window.innerWidth / zoom - note.width) / 2;
  const panY = -note.y + (window.innerHeight / zoom - note.height) / 2;
  useCanvasStore.getState().setCanvas({ panX, panY });
  useUIStore.getState().setSelectedNoteIds(new Set([note._id]));
}

export function CanvasCommandPalette({
  open,
  onOpenChange,
  notes,
  boards,
  onAddNote,
  onPaste,
  onChooseFiles,
  onFitToScreen,
  onSwitchBoard,
}: CanvasCommandPaletteProps) {
  const { theme, setTheme } = useTheme();
  const close = () => onOpenChange(false);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="add, paste, search cards…" />
      <CommandList>
        <CommandEmpty>nothing matches that.</CommandEmpty>
        <CommandGroup heading="create">
          <CommandItem
            onSelect={() => {
              close();
              onAddNote();
            }}
          >
            <IconPlus className="h-4 w-4" />
            new note
            <CommandShortcut>
              <Kbd>N</Kbd>
            </CommandShortcut>
          </CommandItem>
          <CommandItem
            onSelect={() => {
              close();
              onPaste();
            }}
          >
            <IconClipboard className="h-4 w-4" />
            paste
            <CommandShortcut>
              <Kbd>⌘V</Kbd>
            </CommandShortcut>
          </CommandItem>
          <CommandItem
            onSelect={() => {
              close();
              onChooseFiles();
            }}
          >
            <IconFile className="h-4 w-4" />
            choose files
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="view">
          <CommandItem
            onSelect={() => {
              close();
              onFitToScreen();
            }}
          >
            <IconSearch className="h-4 w-4" />
            fit cards to view
            <CommandShortcut>
              <Kbd>0</Kbd>
            </CommandShortcut>
          </CommandItem>
          <CommandItem
            onSelect={() => {
              setTheme(theme === "light" ? "dark" : "light");
              close();
            }}
          >
            {theme === "light" ? <IconMoon className="h-4 w-4" /> : <IconSun className="h-4 w-4" />}
            switch to {theme === "light" ? "dark" : "light"}
          </CommandItem>
        </CommandGroup>
        {boards && boards.length > 0 && onSwitchBoard && (
          <>
            <CommandSeparator />
            <CommandGroup heading="boards">
              {boards.map((board) => (
                <CommandItem
                  key={board._id}
                  onSelect={() => {
                    close();
                    onSwitchBoard(board._id);
                  }}
                >
                  {board.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
        {notes.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="cards on this board">
              {notes.map((note) => (
                <CommandItem
                  key={note._id}
                  value={`${note.title} ${noteKind(note)} ${note.fileName ?? ""}`}
                  onSelect={() => {
                    close();
                    jumpToCard(note);
                  }}
                >
                  <span className="truncate">{note.title || "untitled"}</span>
                  <CommandShortcut>{noteKind(note)}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
