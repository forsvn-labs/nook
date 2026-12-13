import { useEffect, type ReactNode } from 'react';
import { useUIStore } from '@/lib/store';
import { GuestNoteProvider } from '@/lib/note-context';
import { NoteEditorModalWrapper } from '../notes/NoteEditorModalWrapper';
import { GUEST_BOARD_ID, useGuestStore, refreshGuestNotes } from '@/lib/guest-store';
import { isConvexConfigured } from '@/lib/convex-config';
import { useRoute } from '@/lib/router';
import { ChromeSlot } from '@/themes/appearance';
import { useTheme } from '@/lib/theme';
import BoardWorkspace from '../canvas/BoardWorkspace';
import { cn } from '@/lib/utils';
import { addToast } from '@/lib/toast-store';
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
        'theme-key pack-tools',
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
  const { board: theme } = useTheme();

  useEffect(() => {
    setCurrentBoard(GUEST_BOARD_ID);
    void refreshGuestNotes().catch(error => addToast({ title: error.message, variant: 'error', duration: 0 }));
  }, [setCurrentBoard]);

  return (
    <div className="h-dvh bg-[var(--canvas-bg)] text-foreground relative overflow-hidden">
      <div className="theme-brand" data-canvas-chrome>
        <button type="button" aria-label="About Nook" onClick={() => navigate('/home')}>
          <theme.Mark/><strong>nook</strong>
        </button>
        <ChromeSlot name="board"><span>My corner</span></ChromeSlot>
      </div>
      <div className="guest-pack" data-canvas-chrome>
        {isConvexConfigured ? <GuestSignInChip /> : <GuestPackChip />}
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

function GuestSignInChip() {
  const { navigate } = useRoute();
  const notes = useGuestStore((s) => s.notes);
  const activeNoteCount = notes.filter((n) => !n.trashed).length;
  const shouldGraduate = activeNoteCount >= GRADUATE_AT_NOTES;

  if (shouldGraduate) {
    return (
      <button
        type="button"
        onClick={() => navigate('/login')}
        className="rounded-[var(--radius)] border-2 border-border bg-primary px-3 py-2 font-[family-name:var(--font-body)] text-sm font-medium text-primary-foreground shadow-[var(--shadow-sticky)] hover:bg-[var(--yellow-500)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        sign in to save
      </button>
    );
  }

  return (
    <IndexCard>
      <button
        type="button"
        onClick={() => navigate('/login')}
        className="text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        sign in
      </button>
    </IndexCard>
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
