import { useEffect } from 'react';
import { useUIStore } from '@/lib/store';
import { GuestNoteProvider } from '@/lib/note-context';
import { NoteEditorModalWrapper } from '../notes/NoteEditorModalWrapper';
import { GUEST_BOARD_ID, useGuestStore } from '@/lib/guest-store';
import { isConvexConfigured } from '@/lib/convex';
import { useRoute } from '@/lib/router';
import { SoftYellowChip } from '../shared/SoftYellowChip';
import { LogoMark } from '../shared/LogoMark';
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
    <div className="h-dvh bg-background text-foreground relative overflow-hidden">
      <div className="absolute left-3 top-3 z-40 flex items-center gap-2 rounded-[var(--radius-lg)] border-2 border-border bg-card px-2 py-1.5 shadow-md sm:left-6 sm:top-4">
        <LogoMark className="h-7 w-7" />
        <span className="font-[var(--font-display)] text-sm font-medium text-foreground">Nook</span>
        <button
          type="button"
          onClick={() => navigate('/home')}
          className="rounded-md px-1.5 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          about
        </button>
      </div>
      <div className="absolute right-3 top-3 z-40 sm:right-6 sm:top-4">
        {isConvexConfigured ? (
          shouldGraduate ? (
            <SoftYellowChip asButton onClick={() => navigate('/login')}>
              sign in to save
            </SoftYellowChip>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="rounded-[var(--radius-lg)] border-2 border-border bg-card px-3 py-1.5 text-sm text-muted-foreground shadow-md hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              sign in
            </button>
          )
        ) : (
          <span className="rounded-[var(--radius-lg)] border-2 border-border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-md">
            stays in this browser
          </span>
        )}
      </div>

      <GuestNoteProvider>
        <div className="h-full">
          <BoardWorkspace emptyState="guest" />
          <NoteEditorModalWrapper />
        </div>
      </GuestNoteProvider>
    </div>
  );
}
