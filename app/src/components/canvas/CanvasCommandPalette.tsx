import {
  IconClipboard,
  IconDownload,
  IconFile,
  IconFolderPlus,
  IconKeyboard,
  IconMoon,
  IconPlus,
  IconSearch,
  IconShare,
  IconSun,
  IconUpload,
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
import { keyNames } from "@/lib/canvas-hotkeys";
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
  onShowCard: (note: NoteData) => void;
  onShowShortcuts: () => void;
  onSwitchBoard?: (id: string) => void;
  onCreateSpace?: () => void;
  onGroupSelection?: () => void;
  onDownload?: () => void;
  onShare?: () => void;
  onImport?: () => void;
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
  onShowCard,
  onShowShortcuts,
  onSwitchBoard,
  onCreateSpace,
  onGroupSelection,
  onDownload,
  onShare,
  onImport,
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
              <Kbd>{keyNames("Mod V").join(" ")}</Kbd>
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
          {onCreateSpace && (
            <CommandItem
              onSelect={() => {
                close();
                onCreateSpace();
              }}
            >
              <IconFolderPlus className="h-4 w-4" />
              new drop space
              <CommandShortcut>
                <Kbd>F</Kbd>
              </CommandShortcut>
            </CommandItem>
          )}
          {onGroupSelection && (
            <CommandItem
              onSelect={() => {
                close();
                onGroupSelection();
              }}
            >
              <IconFolderPlus className="h-4 w-4" />
              group selected cards
              <CommandShortcut>
                <Kbd>{keyNames("Mod G").join(" ")}</Kbd>
              </CommandShortcut>
            </CommandItem>
          )}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="this nook">
          {onDownload && (
            <CommandItem
              onSelect={() => {
                close();
                onDownload();
              }}
            >
              <IconDownload className="h-4 w-4" />
              download this nook
            </CommandItem>
          )}
          {onShare && (
            <CommandItem
              onSelect={() => {
                close();
                onShare();
              }}
            >
              <IconShare className="h-4 w-4" />
              share this nook
            </CommandItem>
          )}
          {onImport && (
            <CommandItem
              onSelect={() => {
                close();
                onImport();
              }}
            >
              <IconUpload className="h-4 w-4" />
              open a nook file
            </CommandItem>
          )}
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
          <CommandItem
            onSelect={() => {
              close();
              onShowShortcuts();
            }}
          >
            <IconKeyboard className="h-4 w-4" />
            keyboard shortcuts
            <CommandShortcut>
              <Kbd>?</Kbd>
            </CommandShortcut>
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
                    onShowCard(note);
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
