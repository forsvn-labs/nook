import React, {
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import type { NoteData, NoteUpdates } from "@/lib/note-context";
import { sanitizeHtml } from "@/lib/ingest";
import { addToast } from "@/lib/toast-store";
import { useUIStore } from "@/lib/store";
import { IconTrash, IconCheck, IconPalette, IconCopy } from "@tabler/icons-react";
import { DEFAULT_NOTE_TITLE, NOTE_COLORS, parseNoteColor } from "@/lib/constants";
import type { NoteColor } from "@/lib/constants";
import { noteFieldsEqual, notePreviewText, relativeTime } from "@/lib/utils";
import { NoteColorPicker } from "./NoteColorPicker";
import { noteJitterDegrees, noteVariant } from "@/lib/canvas-viewport";
import { notePreviewHtml } from "./note-preview";
import { CardExportActions } from "@/components/cards/CardExportActions";
import { Skin } from "@/themes/appearance";
import { itemType } from "@/themes/items";
import type { Item } from "@/themes/contract";

interface StickyNoteProps {
  note: NoteData;
  isHidden?: boolean;
  isDragging?: boolean;
  isTopNote?: boolean;
  isSelected?: boolean;
  onTrash: (noteId: string) => void;
  onBringToFront: (noteId: string) => void;
  onUpdateColor: (noteId: string, color: NoteColor) => void;
  onPatch?: (noteId: string, updates: NoteUpdates) => void;
  onOpenNote?: () => void;
}

export const StickyNote = React.memo(
  function StickyNote({
    note,
    isHidden,
    isDragging,
    isTopNote,
    isSelected = false,
    onTrash,
    onBringToFront,
    onUpdateColor,
    onPatch,
    onOpenNote,
  }: StickyNoteProps) {
    const toggleNoteSelection = useUIStore((state) => state.toggleNoteSelection);
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [localColor, setLocalColor] = useState<NoteColor>(parseNoteColor(note.color));
    const [showMetaActions, setShowMetaActions] = useState(false);
    const colorBtnRef = useRef<HTMLButtonElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const previewRef = useRef<HTMLDivElement>(null);

    const wasDraggingRef = useRef(false);
    const clickGuardRef = useRef(false);

    useEffect(() => {
      if (isDragging) {
        wasDraggingRef.current = true;
        clickGuardRef.current = true;
      } else if (wasDraggingRef.current) {
        wasDraggingRef.current = false;
        const timer = setTimeout(() => {
          clickGuardRef.current = false;
        }, 150);
        return () => clearTimeout(timer);
      }
    }, [isDragging]);

    const cardPreviewText = useMemo(
      () => notePreviewText(note.title, note.description),
      [note.title, note.description],
    );
    const item = itemType(note);
    const timeAgo = relativeTime(note._creationTime);
    const colorLabel = NOTE_COLORS.find((color) => color.name === localColor)?.label ?? "Paper";

    const openModal = useCallback(
      (event?: React.MouseEvent) => {
        if (clickGuardRef.current) return;
        // Shift/Cmd/Ctrl-click selects the card; the canvas handles it on pointer down.
        if (event && (event.shiftKey || event.metaKey || event.ctrlKey)) return;
        if (onOpenNote) {
          onOpenNote();
          return;
        }
        useUIStore.getState().setEditingNoteId(note._id);
      },
      [note._id, onOpenNote],
    );

    const handleCheckboxClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      toggleNoteSelection(note._id);
    };

    const stopPropagation = useCallback((e: React.PointerEvent) => e.stopPropagation(), []);

    // Optimistic color: instant DOM feedback, Convex reconciles in background.
    useEffect(() => {
      setLocalColor(parseNoteColor(note.color));
    }, [note.color]);

    // The meta actions (rich HTML / copy CSV) are secondary. Keep them out of
    // short cards instead of letting the row overflow into the footer.
    // `data-overflow` lets the card fade a cut-off last line instead of slicing it.
    const hasMetaActions = Boolean(note.htmlAlt || note.textPreview);
    useLayoutEffect(() => {
      const content = contentRef.current;
      const title = titleRef.current;
      const preview = previewRef.current;
      if (!content || !title || !preview) return;

      const measure = () => {
        const style = getComputedStyle(content);
        const innerHeight =
          content.clientHeight -
          Number.parseFloat(style.paddingTop) -
          Number.parseFloat(style.paddingBottom);
        // The floating footer must still fit when revealed on hover or focus.
        const text = title.offsetHeight + 8 + preview.offsetHeight;
        content.toggleAttribute("data-overflow", text > innerHeight + 2);
        setShowMetaActions(hasMetaActions && innerHeight >= text + 30 + 46);
      };

      measure();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measure);
      observer.observe(content);
      observer.observe(title);
      observer.observe(preview);
      return () => observer.disconnect();
    }, [hasMetaActions, note.htmlAlt, note.textPreview, cardPreviewText]);

    const handleNoteColorChange = useCallback(
      (color: NoteColor) => {
        setLocalColor(color);
        const stickyEl = colorBtnRef.current?.closest(".sticky-note");
        if (stickyEl instanceof HTMLElement) {
          stickyEl.style.backgroundColor = color !== "default" ? `var(--note-bg-${color})` : "";
        }
        onUpdateColor(note._id, color);
        setShowColorPicker(false);
      },
      [onUpdateColor, note._id],
    );

    const handleClick = useCallback(
      (event: React.MouseEvent) => {
        if (event.shiftKey || event.metaKey || event.ctrlKey) return;
        if (!isTopNote && !clickGuardRef.current) onBringToFront(note._id);
      },
      [isTopNote, onBringToFront, note._id],
    );

    // Hot path — per-note per-frame during drag/pan. Template literals avoid cn() overhead.
    const wrapperClassName = `group note-shell touch-none h-full outline-none${isHidden ? " invisible pointer-events-none" : ""}`;
    const cardClassName = `group sticky-note bg-[var(--surface-note)] border-[1.5px] border-[var(--note-border)] cursor-grab active:cursor-grabbing h-full overflow-hidden flex flex-col${isDragging ? " sticky-note-dragging" : ""}${isSelected && !isDragging ? " sticky-note-selected" : ""}`;

    const cardStyle = useMemo((): CSSProperties => {
      const style: CSSProperties = {};
      if (localColor !== "default") {
        style.backgroundColor = `var(--note-bg-${localColor})`;
      }
      // SAFETY: --note-jitter is a custom property for note-shell CSS; React's CSSProperties omits dashed keys.
      Object.assign(style, { "--note-jitter": `${noteJitterDegrees(note._id)}deg` });
      return style;
    }, [localColor, note._id]);

    const handleKeyDown = useCallback(
      (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter") {
          event.preventDefault();
          event.stopPropagation();
          openModal();
        } else if (event.key === " ") {
          event.preventDefault();
          event.stopPropagation();
          toggleNoteSelection(note._id);
        } else if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          event.stopPropagation();
          onTrash(note._id);
        } else if (event.key.toLowerCase() === "p") {
          event.preventDefault();
          event.stopPropagation();
          setShowColorPicker(true);
        }
      },
      [note._id, onTrash, openModal, toggleNoteSelection],
    );

    return (
      <div
        className={wrapperClassName}
        data-item={item}
        data-color={localColor}
        data-variant={noteVariant(note._id)}
        aria-hidden={isHidden || undefined}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        tabIndex={isHidden ? -1 : 0}
        role="group"
        aria-label={`Sticky note, ${colorLabel}. ${note.title || DEFAULT_NOTE_TITLE}. ${cardPreviewText ? `Content: ${cardPreviewText}. ` : ""}Press Enter to edit, Space to select, or Delete to remove.`}
      >
        <div className="absolute right-2 top-2 z-20" onPointerDown={stopPropagation}>
          <button
            type="button"
            className={`note-action flex items-center justify-center rounded-md border-[1.5px] transition-[background-color,border-color,opacity] ${isSelected ? "border-border bg-primary text-primary-foreground" : "border-border bg-card text-transparent card-chrome-hover"}`}
            onClick={handleCheckboxClick}
            aria-label={isSelected ? "Deselect note" : "Select note"}
            aria-pressed={isSelected}
          >
            {isSelected && <IconCheck className="w-3 h-3" strokeWidth={3} />}
          </button>
        </div>

        <div className={cardClassName} style={cardStyle} onClick={openModal}>
          <span
            className="note-pushpin absolute left-3 top-3 h-4 w-4 rounded-full border-[1.5px] border-foreground shadow-xs"
            style={{ backgroundColor: `var(--note-swatch-${localColor})` }}
            aria-hidden
          />
          <div ref={contentRef} className="min-h-0 flex-1 overflow-hidden p-4 pt-10">
            <Skin item={item} note={note}>
              {item === "color" && (
                <div
                  data-swatch
                  style={{ backgroundColor: cardPreviewText || note.title.trim() }}
                />
              )}
              <h3
                ref={titleRef}
                className={`mb-2 truncate text-base font-medium leading-6 ${note.title === DEFAULT_NOTE_TITLE ? "text-muted-foreground" : "text-foreground"}`}
              >
                {item === "color" ? cardPreviewText || note.title : note.title}
              </h3>
              <div ref={previewRef}>
                {cardPreviewText && item !== "color" && (
                  <NotePreview note={note} item={item} text={cardPreviewText} />
                )}
                {!cardPreviewText && note.title === DEFAULT_NOTE_TITLE && (
                  <p className="text-sm leading-6 text-muted-foreground">
                    Click to write something down.
                  </p>
                )}
              </div>
            </Skin>
            {showMetaActions && (
              <div
                className="mt-2 flex flex-wrap gap-1"
                onPointerDown={stopPropagation}
                onClick={(event) => event.stopPropagation()}
              >
                {note.htmlAlt && onPatch && (
                  <button
                    type="button"
                    className="rounded-full border-[1.5px] border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                    onClick={() =>
                      onPatch(note._id, { description: sanitizeHtml(note.htmlAlt ?? "") })
                    }
                  >
                    rich HTML
                  </button>
                )}
                {note.textPreview && (
                  <button
                    type="button"
                    className="rounded-full border-[1.5px] border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      void navigator.clipboard.writeText(note.textPreview ?? "").then(
                        () => addToast({ title: "CSV copied", variant: "success" }),
                        () => addToast({ title: "couldn't copy just now", variant: "warning" }),
                      );
                    }}
                  >
                    <IconCopy className="mr-1 inline h-3 w-3" />
                    copy CSV
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="relative z-10 flex shrink-0 items-center gap-1 px-3 pb-2 pt-0">
            <span className="mr-auto select-none text-xs text-muted-foreground">{timeAgo}</span>

            <CardExportActions note={note} labeled={false} className="card-chrome" />

            <div className="relative">
              <button
                ref={colorBtnRef}
                type="button"
                className="notebook-tool card-chrome"
                onPointerDown={stopPropagation}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowColorPicker(!showColorPicker);
                }}
                aria-label="Change note color"
              >
                <IconPalette className="w-3.5 h-3.5" />
              </button>
              {showColorPicker &&
                createPortal(
                  <>
                    <div
                      className="fixed inset-0 z-[9998]"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowColorPicker(false);
                      }}
                    />
                    <div
                      className="fixed z-[9999] rounded-[var(--radius)] border-2 border-border bg-popover p-2 shadow-lg animate-dropdown"
                      style={(() => {
                        const rect = colorBtnRef.current?.getBoundingClientRect();
                        if (!rect) return {};
                        return {
                          left: rect.left + rect.width / 2,
                          top: rect.top,
                          transform: "translate(-50%, calc(-100% - 6px))",
                        };
                      })()}
                      onPointerDown={stopPropagation}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <NoteColorPicker currentColor={localColor} onChange={handleNoteColorChange} />
                    </div>
                  </>,
                  document.body,
                )}
            </div>

            <button
              type="button"
              className="notebook-tool hover:text-destructive card-chrome"
              onPointerDown={stopPropagation}
              onClick={(e) => {
                e.stopPropagation();
                onTrash(note._id);
              }}
              aria-label="Move to trash"
            >
              <IconTrash className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  },
  (prev, next) => {
    if (prev.isHidden !== next.isHidden) return false;
    if (prev.isDragging !== next.isDragging) return false;
    if (prev.isTopNote !== next.isTopNote) return false;
    if (prev.isSelected !== next.isSelected) return false;
    if (prev.onPatch !== next.onPatch) return false;
    return noteFieldsEqual(prev.note, next.note);
  },
);

function NotePreview({ note, item, text }: { note: NoteData; item: Item; text: string }) {
  if (item === "code") return <pre>{text}</pre>;
  if (item === "checklist") {
    const checks = Array.from(
      (note.description ?? "").matchAll(/data-checked=["'](true|false)["']/gi),
    );
    return (
      <ul className="task-preview">
        {text
          .split("\n")
          .filter(Boolean)
          .slice(0, 8)
          .map((line, index) => (
            <li key={index}>
              <span>
                {checks[index]?.[1] === "true" || /^(?:[-*] )?\[x\]/i.test(line) ? (
                  <IconCheck size={15} />
                ) : null}
              </span>
              {line.replace(/^(?:[-*] )?\[[ xX]\]\s*/, "")}
            </li>
          ))}
      </ul>
    );
  }
  return (
    // `inert` keeps preview links out of the tab order. Open the note to use them.
    <div
      inert
      className="note-rich pointer-events-none text-sm leading-6 text-foreground"
      dangerouslySetInnerHTML={{ __html: notePreviewHtml(note.title, note.description) }}
    />
  );
}
