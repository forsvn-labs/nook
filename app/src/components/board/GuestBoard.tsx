import { useEffect, type ReactNode } from 'react';
import { useUIStore } from '@/lib/store';
import { GuestNoteProvider } from '@/lib/note-context';
import { NoteEditorModalWrapper } from '../notes/NoteEditorModalWrapper';
import { GUEST_BOARD_ID, useGuestStore } from '@/lib/guest-store';
import { isConvexConfigured } from '@/lib/convex';
import { useRoute } from '@/lib/router';
import { LogoMark } from '../shared/LogoMark';
import BoardWorkspace from '../canvas/BoardWorkspace';
import { cn } from '@/lib/utils';
import { useBoardPack } from '@/hooks/use-board-pack';

const GRADUATE_AT_NOTES = 2;

function IndexCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-[var(--radius)] border-2 border-border bg-card px-3 py-2 shadow-[var(--shadow-sticky)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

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
    <div className="h-dvh bg-[var(--canvas-bg)] text-foreground relative overflow-hidden">
      <div className="absolute left-3 top-3 z-40 origin-top-left motion-safe:-rotate-1 sm:left-6 sm:top-4">
        <IndexCard>
          <LogoMark className="h-8 w-8" />
          <div className="flex flex-col items-start leading-tight">
            <span
              className="font-[var(--font-display)] text-base font-medium text-foreground"
              style={{ fontVariationSettings: "'SOFT' 80, 'opsz' 24" }}
            >
              Nook
            </span>
            <button
              type="button"
              onClick={() => navigate('/home')}
              className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              about
            </button>
          </div>
        </IndexCard>
      </div>
      <div className="absolute right-3 top-3 z-40 origin-top-right motion-safe:rotate-1 sm:right-6 sm:top-4">
        {isConvexConfigured ? (
          shouldGraduate ? (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="rounded-[var(--radius)] border-2 border-border bg-primary px-3 py-2 font-[var(--font-body)] text-sm font-medium text-primary-foreground shadow-[var(--shadow-sticky)] hover:bg-[var(--yellow-500)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              sign in to save
            </button>
          ) : (
            <IndexCard>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                sign in
              </button>
            </IndexCard>
          )
        ) : (
          <GuestPackChip />
        )}
      </div>

      <GuestNoteProvider>
        <div className="h-full">
          <BoardWorkspace emptyState="guest" boardName="Nook" />
          <NoteEditorModalWrapper />
        </div>
      </GuestNoteProvider>
    </div>
  );
}

function GuestPackChip() {
  const notes = useGuestStore((state) => state.notes);
  const actions = useGuestStore((state) => state.actions);
  const pack = useBoardPack({
    boardId: GUEST_BOARD_ID,
    boardName: "Nook",
    notes: notes.filter((note) => !note.trashed),
    isGuest: true,
    createNote: actions.createNote,
    importNotes: actions.importNotes,
  });

  return (
    <IndexCard className="gap-3">
      <button
        type="button"
        className="text-sm text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => void pack.exportPack(false)}
      >
        download
      </button>
      <button
        type="button"
        className="text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => void pack.exportPack(true)}
      >
        share
      </button>
      <button
        type="button"
        className="text-sm text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={pack.openFilePicker}
      >
        open
      </button>
      <input
        ref={pack.fileRef}
        type="file"
        accept=".nook.json,.nook,application/json"
        className="sr-only"
        aria-label="Open a Nook file"
        onChange={(event) => void pack.onPackFile(event.target.files)}
      />
    </IndexCard>
  );
}
