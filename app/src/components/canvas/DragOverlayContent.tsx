import { useLayoutEffect, useMemo, useRef } from 'react';
import type { NoteData } from '@/lib/note-context';
import { DEFAULT_NOTE_WIDTH, DEFAULT_NOTE_HEIGHT, DRAG_LIFT_DURATION_MS } from '@/lib/constants';
import { stripHtml } from '@/lib/utils';
import { noteKind } from '@/lib/note-context';
import { formatBytes } from '@/lib/ingest';
import { useUIStore } from '@/lib/store';
import { useCanvasStore } from '@/lib/canvas-store';

function NoteOverlayCard({ note, width, height, className }: { note: NoteData; width: number; height: number; className?: string }) {
  const kind = noteKind(note);
  return (
    <div
      className={`overflow-hidden border-[1.5px] border-border bg-card p-4 shadow-[var(--shadow-sticky)] ${className ?? ''}`}
      style={{ width, height, borderRadius: 'var(--radius)' }}
    >
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{kind}</p>
      <h3 className="mt-1 line-clamp-3 font-[family-name:var(--font-display)] text-sm text-foreground/90">{note.title}</h3>
      {kind === 'note' && note.description && (
        <p className="mt-1.5 line-clamp-3 text-[13px] text-foreground/60">{stripHtml(note.description)}</p>
      )}
      {(kind === 'image' || kind === 'video' || kind === 'document' || kind === 'audio') && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {note.fileName ?? labelOrSize(note)}
        </p>
      )}
    </div>
  );
}

function labelOrSize(note: NoteData): string {
  if (note.fileSize) return formatBytes(note.fileSize);
  return note.mime ?? 'file';
}

interface ActiveNoteOverlayProps {
  note: NoteData;
  activeId: string;
  dragSelectedIds: string[];
}

export function ActiveNoteOverlay({ note, activeId, dragSelectedIds }: ActiveNoteOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  // Sync zoom to DOM imperatively — avoids re-render on every zoom change during drag
  // Delay initial apply so the CSS lift animation (0.1s) plays first
  useLayoutEffect(() => {
    const el = overlayRef.current;
    if (!el) return;
    const apply = (zoom: number) => {
      el.style.transform = `scale(${zoom}) rotate(-1.5deg)`;
    };
    let prevZoom = useCanvasStore.getState().zoom;
    // Let the CSS animation play, then set inline transform after it finishes
    const initTimer = setTimeout(() => apply(prevZoom), DRAG_LIFT_DURATION_MS + 10);
    const unsub = useCanvasStore.subscribe((state) => {
      if (state.zoom !== prevZoom) {
        prevZoom = state.zoom;
        apply(state.zoom);
      }
    });
    return () => { clearTimeout(initTimer); unsub(); };
  }, []);

  // Use drag-time snapshot; fall back to current selection only if snapshot is empty
  const overlaySelection = useMemo(() => {
    if (dragSelectedIds.length > 0) return dragSelectedIds;
    return Array.from(useUIStore.getState().selectedNoteIds);
  }, [dragSelectedIds]);

  const isMultiDrag = overlaySelection.length > 1 && overlaySelection.includes(activeId);
  const overlayWidth = note.width > 0 ? note.width : DEFAULT_NOTE_WIDTH;
  const overlayHeight = note.height > 0 ? note.height : DEFAULT_NOTE_HEIGHT;
  const stackCount = isMultiDrag ? Math.min(overlaySelection.length - 1, 3) : 0;

  return (
    <div
      ref={overlayRef}
      className="relative drag-overlay-lift"
      style={{ transformOrigin: 'top left' }}
    >
      {Array.from({ length: stackCount }, (_, i) => (
        <div
          key={i}
          className="absolute inset-0 rounded-[var(--radius-sm)] border-[1.5px] border-[var(--note-border)] bg-[var(--surface-note)] shadow-md"
          style={{
            width: overlayWidth,
            transform: `translate3d(${(i + 1) * 5}px, ${(i + 1) * 5}px, 0) scale(${1 - (i + 1) * 0.03}) rotate(${(i + 1) * 3}deg)`,
            opacity: 0.55 - i * 0.12,
            zIndex: -i - 1,
          }}
        />
      ))}

      {isMultiDrag && (
        <div className="absolute -top-3 -right-3 z-10 flex items-center justify-center w-7 h-7 bg-primary text-primary-foreground text-xs font-bold rounded-full shadow-lg ring-2 ring-background">
          {overlaySelection.length}
        </div>
      )}

      <NoteOverlayCard note={note} width={overlayWidth} height={overlayHeight} />
    </div>
  );
}
