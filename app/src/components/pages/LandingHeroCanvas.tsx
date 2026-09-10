import { useCallback, useMemo, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { GuestNoteProvider, useNoteContext } from "@/lib/note-context";
import { GUEST_BOARD_ID } from "@/lib/guest-store";
import { useCanvasIngest } from "@/hooks/use-canvas-ingest";
import { DropOverlay } from "@/components/ingest/DropOverlay";
import { PasteCaptureDialog } from "@/components/ingest/PasteCaptureDialog";
import { CanvasCard } from "@/components/cards/CanvasCard";
import { ChibiTigerMark } from "@/components/shared/ChibiTigerMark";
import type { NoteColor } from "@/lib/constants";
import { handleMutationError } from "@/lib/mutation-error";
import { useRoute } from "@/lib/router";

function MiniBoard() {
  const reduce = useReducedMotion();
  const canvasRef = useRef<HTMLDivElement>(null);
  const { navigate } = useRoute();
  const { notes: allNotes, actions } = useNoteContext();
  const notes = useMemo(
    () => (allNotes ?? []).filter((note) => !note.trashed).slice(-6),
    [allNotes],
  );
  const maxZIndex = useMemo(
    () => notes.reduce((max, note) => Math.max(max, note.zIndex), 0),
    [notes],
  );

  const screenToCanvas = useCallback((clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 48, y: 48 };
    return {
      x: Math.max(24, clientX - rect.left - 40),
      y: Math.max(24, clientY - rect.top - 40),
    };
  }, []);

  const viewportCenter = useCallback((width: number, height: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const wellW = rect?.width ?? 480;
    const wellH = rect?.height ?? 480;
    return {
      x: Math.max(24, (wellW - width) / 2),
      y: Math.max(24, (wellH - height) / 2),
    };
  }, []);

  const ingest = useCanvasIngest({
    boardId: GUEST_BOARD_ID,
    isGuest: true,
    canvasRef,
    screenToCanvas,
    viewportCenter,
    maxZIndex,
    createNote: actions.createNote,
    updateNote: actions.updateNote,
    onLimit: () => handleMutationError(new Error("NoteLimitReached")),
  });

  const onTrash = useCallback((id: string) => {
    void actions.trashNote(id);
  }, [actions]);
  const onFront = useCallback((id: string) => {
    void actions.bringToFront(id);
  }, [actions]);
  const onColor = useCallback((id: string, color: NoteColor) => {
    void actions.updateNote(id, { color });
  }, [actions]);
  const onResize = useCallback((id: string, width: number, height: number) => {
    void actions.updateNote(id, { width, height });
  }, [actions]);

  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div
        aria-hidden
        className="absolute -left-3 top-8 z-10 h-7 w-16 rotate-[-12deg] rounded-sm border-[1.5px] border-border bg-[var(--pink-200)] shadow-xs dark:bg-[var(--pink-400)]"
      />
      <div
        aria-hidden
        className="absolute -right-2 top-16 z-10 h-6 w-12 rotate-[18deg] rounded-sm border-[1.5px] border-border bg-[var(--yellow-300)] shadow-xs"
      />
      <div
        ref={canvasRef}
        className="relative aspect-square w-full overflow-hidden rounded-[var(--radius-2xl)] border-2 border-border"
        style={{
          boxShadow: "var(--shadow-lg)",
          backgroundImage: "radial-gradient(circle, var(--canvas-dot) 1.5px, transparent 1.5px)",
          backgroundSize: "32px 32px",
          backgroundColor: "var(--canvas-bg)",
        }}
      >
      {notes.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <ChibiTigerMark size={80} variant="peeking" />
          <p
            className="font-[var(--font-display)] text-2xl font-medium"
            style={{ fontVariationSettings: "'SOFT' 80, 'opsz' 72" }}
          >
            drop anything here
          </p>
          <p className="text-sm text-muted-foreground">a picture, a link, a file, a thought.</p>
        </div>
      )}
      {notes.map((note) => (
        <motion.div
          key={note._id}
          className="absolute"
          style={{
            left: Math.min(note.x, 320),
            top: Math.min(note.y, 320),
            width: Math.min(note.width, 220),
            height: Math.min(note.height, 180),
            zIndex: note.zIndex,
          }}
          initial={reduce ? false : { scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 28, mass: 1 }}
        >
          <CanvasCard
            note={note}
            isGuest
            onTrash={onTrash}
            onBringToFront={onFront}
            onUpdateColor={onColor}
            onResize={onResize}
            onFetchLink={ingest.fetchLink}
            onOpenNote={() => navigate("/")}
          />
        </motion.div>
      ))}
      <DropOverlay active={ingest.dragging} hoverKind={ingest.hoverKind} />
      <PasteCaptureDialog
        open={ingest.pasteCapture}
        onOpenChange={ingest.setPasteCapture}
        onSubmit={(text) => void ingest.submitPasteCapture(text)}
      />
      <input
        ref={ingest.fileInputRef}
        type="file"
        multiple
        className="sr-only"
        aria-label="Choose files"
        onChange={(event) => void ingest.onFilesPicked(event.target.files)}
      />
      <p className="sr-only">
        Live mini canvas. Drop a file or paste to create a real card on your guest board.
      </p>
    </div>
    </div>
  );
}

export function LandingHeroCanvas() {
  return (
    <GuestNoteProvider>
      <MiniBoard />
    </GuestNoteProvider>
  );
}
