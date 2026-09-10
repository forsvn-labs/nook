import { useEffect } from 'react';
import { useUIStore } from '@/lib/store';
import { GuestNoteProvider } from '@/lib/note-context';
import { NoteEditorModalWrapper } from '../notes/NoteEditorModalWrapper';
import { GUEST_BOARD_ID, useGuestStore } from '@/lib/guest-store';
import { isConvexConfigured } from '@/lib/convex';
import { useRoute } from '@/lib/router';
import { SoftYellowChip } from '../shared/SoftYellowChip';
import { LogoMark } from '../shared/LogoMark';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import BoardWorkspace from '../canvas/BoardWorkspace';

const GRADUATE_AT_NOTES = 2;

export function GuestBoard() {
  const setCurrentBoard = useUIStore((state) => state.setCurrentBoard);
  const { navigate } = useRoute();

  const notes = useGuestStore((s) => s.notes);
  const activeNoteCount = notes.filter((n) => !n.trashed).length;

  useEffect(() => {
    setCurrentBoard(GUEST_BOARD_ID);
  }, [setCurrentBoard]);

  const shouldGraduate = activeNoteCount >= GRADUATE_AT_NOTES;

  return (
    <div className="h-dvh bg-background text-foreground flex flex-col overflow-hidden">
      <header className="relative z-30 shrink-0 flex items-center justify-between px-5 py-3 border-b-2 border-border bg-background">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/home')}
            aria-label="Nook home"
            className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LogoMark className="h-8 w-8" />
            <span className="font-[var(--font-display)] text-base font-medium text-foreground">
              Nook
            </span>
          </button>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="hidden rounded-md px-2 text-xs text-muted-foreground hover:text-foreground sm:inline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                this board lives here
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 text-sm">
              Cards stay in this browser until you sign in. Drop or paste anything — it will not leave the device.
            </PopoverContent>
          </Popover>
        </div>
        {isConvexConfigured ? (
          shouldGraduate ? (
            <SoftYellowChip asButton onClick={() => navigate('/login')}>
              sign in to save
            </SoftYellowChip>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              sign in to save
            </button>
          )
        ) : (
          <span className="text-xs text-muted-foreground">this board stays in the browser</span>
        )}
      </header>

      <div className="relative flex-1 overflow-hidden">
        <GuestNoteProvider>
          <BoardWorkspace emptyState="guest" />
          <NoteEditorModalWrapper />
        </GuestNoteProvider>
      </div>
    </div>
  );
}
