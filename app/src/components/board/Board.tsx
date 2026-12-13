import { useMemo, useState } from "react";
import { useUIStore, LAST_BOARD_KEY } from "@/lib/store";
import { useBoardMutations, useBoardsWithCounts, useNotes } from "@/lib/convex-hooks";
import { addToast } from "@/lib/toast-store";
import { ConfirmDialog } from "../shared/ConfirmDialog";
import { CreateBoardDialog } from "./CreateBoardDialog";
import { UserMenu } from "../auth/UserMenu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SoftYellowChip } from "@/components/shared/SoftYellowChip";
import { ChibiTigerMark } from "@/components/shared/ChibiTigerMark";
import {
  IconPlus,
  IconEdit,
  IconTrash,
  IconChevronLeft,
  IconAlertTriangle,
  IconDots,
} from "@tabler/icons-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, relativeTime } from "@/lib/utils";
import { useSyncState } from "@/lib/sync-store";
import type { BoardId } from "@/lib/types";
import type { Id } from "../../../convex/_generated/dataModel";
import { AuthNoteProvider } from "@/lib/auth-note-provider";
import { GUEST_BOARD_ID } from "@/lib/guest-store";
import { NoteEditorModalWrapper } from "../notes/NoteEditorModalWrapper";
import BoardWorkspace from "../canvas/BoardWorkspace";
import { ChromeSlot } from "@/themes/appearance";
import { BoardLimitNudge } from "../marketing/BoardLimitNudge";
import { PLAN_LIMITS } from "../../../shared/plans";
import { handleMutationError } from "@/lib/mutation-error";
import { LogoMark } from "@/components/shared/LogoMark";

const MAX_BOARDS = PLAN_LIMITS.free.maxBoards;

type DialogState =
  | { type: "none" }
  | { type: "addBoard" }
  | { type: "deleteBoard" }
  | { type: "boardLimit" };

export function Board() {
  const boardsWithCounts = useBoardsWithCounts();
  const { createBoard, updateBoard, removeBoard } = useBoardMutations();
  const currentBoardId = useUIStore((state) => state.currentBoardId);
  const setCurrentBoard = useUIStore((state) => state.setCurrentBoard);

  const lastBoardId = useMemo(() => {
    try {
      return localStorage.getItem(LAST_BOARD_KEY);
    } catch {
      return null;
    }
  }, []);
  const rawPrefetchId = currentBoardId ?? lastBoardId;
  const prefetchBoardId = rawPrefetchId && rawPrefetchId !== GUEST_BOARD_ID ? rawPrefetchId : null;
  // SAFETY: signed-in Board chrome only prefetches Convex board document ids, never the guest sentinel.
  useNotes(prefetchBoardId ? (prefetchBoardId as Id<"boards">) : null);

  const [newBoardName, setNewBoardName] = useState("");
  const [dialog, setDialog] = useState<DialogState>({ type: "none" });
  const [isEditingBoardName, setIsEditingBoardName] = useState(false);
  const [editingBoardName, setEditingBoardName] = useState("");

  const isLoading = boardsWithCounts === undefined;
  const boardList = useMemo(() => boardsWithCounts ?? [], [boardsWithCounts]);
  const currentBoard = boardList.find((board) => board._id === currentBoardId);

  const resetBoardDialog = () => {
    setNewBoardName("");
    setDialog({ type: "none" });
  };

  const handleAddBoard = async () => {
    if (!newBoardName.trim()) return;
    const name = newBoardName.trim();
    try {
      const id = await createBoard(name);
      resetBoardDialog();
      setCurrentBoard(id);
      addToast({ title: `created "${name}"`, variant: "success" });
    } catch (err) {
      if (err instanceof Error && err.message.includes("BoardLimitReached")) {
        setDialog({ type: "boardLimit" });
      } else {
        handleMutationError(
          err instanceof Error ? err : { message: "Couldn't create that board." },
          "We couldn't create that board. Try again.",
        );
      }
    }
  };

  const handleRenameBoard = async () => {
    if (!currentBoardId || !editingBoardName.trim()) {
      setIsEditingBoardName(false);
      setEditingBoardName("");
      return;
    }
    const oldName = currentBoard?.name;
    const newName = editingBoardName.trim();
    try {
      // SAFETY: rename runs only when currentBoardId is the signed-in Convex board document id.
      await updateBoard(currentBoardId as BoardId, newName);
      setIsEditingBoardName(false);
      setEditingBoardName("");
      if (oldName && oldName !== newName) {
        addToast({ title: `renamed to "${newName}"`, variant: "success" });
      }
    } catch (error) {
      handleMutationError(
        error instanceof Error ? error : { message: "Couldn't rename that board." },
        "We couldn't rename that board. Try again.",
      );
    }
  };

  const confirmDeleteBoard = async () => {
    if (!currentBoardId) return;
    try {
      // SAFETY: delete runs only when currentBoardId is the signed-in Convex board document id.
      await removeBoard(currentBoardId as BoardId);
      setDialog({ type: "none" });
      setCurrentBoard(null);
      addToast({ title: "board deleted", variant: "default" });
    } catch (error) {
      handleMutationError(
        error instanceof Error ? error : { message: "Couldn't delete that board." },
        "We couldn't delete that board. Try again.",
      );
    }
  };

  if (isLoading) {
    return (
      <div
        className="h-dvh bg-background flex flex-col items-center justify-center gap-3 text-center"
        role="status"
      >
        <LogoMark className="h-12 w-12 text-foreground motion-safe:animate-pulse" title="" />
        <p className="font-[family-name:var(--font-display)] text-lg">opening your boards…</p>
      </div>
    );
  }

  const requestNewBoard = () => {
    if (boardList.length >= MAX_BOARDS) {
      setDialog({ type: "boardLimit" });
      return;
    }
    setDialog({ type: "addBoard" });
  };

  if (currentBoardId === null || !currentBoard) {
    return (
      <>
        <BoardListView
          boards={boardList}
          onOpenBoard={setCurrentBoard}
          onNewBoard={requestNewBoard}
          showCreateDialog={dialog.type === "addBoard"}
          newBoardName={newBoardName}
          onChangeNewName={setNewBoardName}
          onConfirmCreate={handleAddBoard}
          onCancelCreate={resetBoardDialog}
        />
        <BoardLimitNudge
          open={dialog.type === "boardLimit"}
          onClose={() => setDialog({ type: "none" })}
        />
      </>
    );
  }

  return (
    <div className="h-dvh bg-background text-foreground flex flex-col overflow-hidden">
      <ChromeSlot name="board">
        <header className="relative z-30 shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b-2 border-border bg-background">
          <button
            type="button"
            onClick={() => setCurrentBoard(null)}
            className="inline-flex items-center gap-1 px-2 py-1 -ml-1 text-sm text-muted-foreground hover:text-foreground rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Back to boards"
          >
            <IconChevronLeft className="w-4 h-4" />
            boards
          </button>

          <div className="flex-1 flex items-center justify-center min-w-0">
            {isEditingBoardName ? (
              <Input
                type="text"
                value={editingBoardName}
                onChange={(e) => setEditingBoardName(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") void handleRenameBoard();
                  if (e.key === "Escape") {
                    setIsEditingBoardName(false);
                    setEditingBoardName("");
                  }
                }}
                onBlur={() => void handleRenameBoard()}
                className="h-9 max-w-[280px] text-center font-[family-name:var(--font-display)] text-xl font-medium border-transparent bg-transparent focus-visible:border-input-border"
                name="board-name-edit"
                aria-label="Board name"
                autoFocus
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingBoardName(currentBoard.name);
                  setIsEditingBoardName(true);
                }}
                className="font-[family-name:var(--font-display)] text-xl font-medium text-foreground truncate max-w-[280px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md px-2"
                title="Rename board"
              >
                {currentBoard.name}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SyncPill />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Board options">
                  <IconDots className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem
                  onClick={() => {
                    setEditingBoardName(currentBoard.name);
                    setIsEditingBoardName(true);
                  }}
                >
                  <IconEdit className="w-4 h-4 mr-2" />
                  rename
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setDialog({ type: "deleteBoard" })}
                  className="text-destructive focus:text-destructive"
                >
                  <IconTrash className="w-4 h-4 mr-2" />
                  delete board
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <UserMenu />
          </div>
        </header>
      </ChromeSlot>

      <ConfirmDialog
        open={dialog.type === "deleteBoard"}
        title="delete this board?"
        description={`"${currentBoard.name}" and all of its cards will be permanently deleted.`}
        confirmText="delete board"
        cancelText="cancel"
        tone="destructive"
        icon={<IconAlertTriangle className="h-5 w-5" />}
        onConfirm={() => void confirmDeleteBoard()}
        onCancel={() => setDialog({ type: "none" })}
      />

      <div className="relative flex-1 overflow-hidden">
        <AuthNoteProvider boardId={currentBoardId}>
          <BoardWorkspace
            boards={boardList.map((board) => ({ _id: board._id, name: board.name }))}
            onSwitchBoard={setCurrentBoard}
            boardName={currentBoard.name}
          />
          <NoteEditorModalWrapper />
        </AuthNoteProvider>
      </div>
    </div>
  );
}

interface BoardSummary {
  _id: string;
  _creationTime: number;
  name: string;
  noteCount: number;
}

interface BoardListViewProps {
  boards: BoardSummary[];
  onOpenBoard: (id: string) => void;
  onNewBoard: () => void;
  showCreateDialog: boolean;
  newBoardName: string;
  onChangeNewName: (v: string) => void;
  onConfirmCreate: () => void | Promise<void>;
  onCancelCreate: () => void;
}

function BoardListView({
  boards,
  onOpenBoard,
  onNewBoard,
  showCreateDialog,
  newBoardName,
  onChangeNewName,
  onConfirmCreate,
  onCancelCreate,
}: BoardListViewProps) {
  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <header className="shrink-0 border-b-2 border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <LogoMark className="h-9 w-9 text-foreground" />
            <span className="font-[family-name:var(--font-display)] text-xl font-medium">Nook</span>
          </div>
          <UserMenu />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-medium">
              your boards
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              A few separate rooms for what’s on your mind.
            </p>
          </div>
          <p className="text-sm text-muted-foreground tabular-nums">
            {boards.length} of {MAX_BOARDS} boards
          </p>
        </div>
        {boards.length === 0 ? (
          <EmptyBoardListState onNewBoard={onNewBoard} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {boards.map((board) => (
              <BoardTile key={board._id} board={board} onClick={() => onOpenBoard(board._id)} />
            ))}
            <NewBoardSlot onClick={onNewBoard} />
          </div>
        )}
      </main>

      <CreateBoardDialog
        open={showCreateDialog}
        value={newBoardName}
        onChange={onChangeNewName}
        onConfirm={onConfirmCreate}
        onCancel={onCancelCreate}
      />
    </div>
  );
}

function BoardTile({ board, onClick }: { board: BoardSummary; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative h-40 rounded-[var(--radius)] border-2 border-border text-left p-5 shadow-sm",
        "transition-[box-shadow,transform] duration-150 ease-out",
        "motion-safe:hover:-translate-x-px motion-safe:hover:-translate-y-px hover:shadow-lg",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
      style={{
        backgroundColor: "var(--card)",
        backgroundImage: "radial-gradient(circle, var(--canvas-dot) 1.5px, transparent 1.5px)",
        backgroundSize: "20px 20px",
      }}
    >
      <h2 className="font-[family-name:var(--font-display)] text-2xl font-medium leading-tight text-foreground line-clamp-2">
        {board.name}
      </h2>
      <p className="absolute bottom-5 left-5 text-sm text-muted-foreground">
        {relativeTime(board._creationTime)}
      </p>
      <div className="absolute bottom-4 right-4">
        <SoftYellowChip>
          {board.noteCount} {board.noteCount === 1 ? "card" : "cards"}
        </SoftYellowChip>
      </div>
    </button>
  );
}

function NewBoardSlot({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group h-40 rounded-[var(--radius)] border-[1.5px] border-dashed border-border bg-transparent text-muted-foreground",
        "flex items-center justify-center gap-2",
        "transition-[background-color,color,border-color] duration-150 ease-out",
        "hover:bg-card hover:text-foreground hover:border-border",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
    >
      <IconPlus className="w-5 h-5" />
      <span className="font-[family-name:var(--font-display)] text-lg font-medium">new board</span>
    </button>
  );
}

function EmptyBoardListState({ onNewBoard }: { onNewBoard: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-6 py-20 text-center">
      <ChibiTigerMark size={120} variant="holding-notes" />
      <div className="space-y-2">
        <p className="font-[family-name:var(--font-display)] text-2xl font-medium text-foreground">
          a room of your own.
        </p>
        <p className="text-sm text-muted-foreground">Start one board. You can make up to three.</p>
      </div>
      <Button onClick={onNewBoard}>
        <IconPlus className="w-4 h-4" />
        start a board
      </Button>
    </div>
  );
}

function SyncPill() {
  const state = useSyncState();

  if (state === "offline") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground max-w-[280px] truncate">
        <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" aria-hidden />
        <span className="hidden sm:inline">offline — changes will sync when you're back</span>
        <span className="sm:hidden">offline</span>
      </span>
    );
  }

  if (state === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">
        <span
          className="h-1.5 w-1.5 rounded-full bg-muted-foreground motion-safe:animate-pulse"
          aria-hidden
        />
        saving
      </span>
    );
  }

  return (
    <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border-2 border-border bg-[var(--green-300)] px-2.5 py-1 text-xs font-medium text-[var(--ink-900)]">
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink-900)]" aria-hidden />
      synced
    </span>
  );
}
