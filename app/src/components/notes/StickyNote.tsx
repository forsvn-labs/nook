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
import { IconCheck, IconPalette, IconCopy } from "@tabler/icons-react";
import { DEFAULT_NOTE_TITLE, NOTE_COLORS, parseNoteColor } from "@/lib/constants";
import type { NoteColor } from "@/lib/constants";
import { noteFieldsEqual, notePreviewText } from "@/lib/utils";
import { NoteColorPicker } from "./NoteColorPicker";
import { noteJitterDegrees, noteVariant } from "@/lib/canvas-viewport";
import { cardPreviewTextFor, checklistItemsFromHtml, notePreviewHtml } from "./note-preview";
import { CardToolbar } from "@/components/cards/CardToolbar";
import { clickOpens, focusCameFromPointer } from "@/lib/canvas-pointer";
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

    const previewText = useMemo(
      () => notePreviewText(note.title, note.description),
      [note.title, note.description],
    );
    const item = useMemo(() => itemType(note, previewText), [note, previewText]);
    const cardPreviewText = useMemo(
      () => cardPreviewTextFor(item, previewText, note.description),
      [item, note.description, previewText],
    );
    const cardPreviewHtml = useMemo(
      () =>
        item === "rich" || item === "short" ? notePreviewHtml(note.title, note.description) : "",
      [item, note.title, note.description],
    );
    const colorLabel = NOTE_COLORS.find((color) => color.name === localColor)?.label ?? "Paper";

    const openModal = useCallback(() => {
      if (onOpenNote) onOpenNote();
      else useUIStore.getState().setEditingNoteId(note._id);
    }, [note._id, onOpenNote]);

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
        const text = title.offsetHeight + 8 + preview.offsetHeight;
        setShowMetaActions(hasMetaActions && innerHeight >= text + 30);
        return text > innerHeight + 2;
      };

      // Let sibling layout effects finish reading before a fade invalidates layout.
      // The microtask still runs before paint. ResizeObserver runs after layout.
      const overflow = measure();
      queueMicrotask(() => content.toggleAttribute("data-overflow", overflow));
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(() =>
        content.toggleAttribute("data-overflow", measure()),
      );
      observer.observe(content);
      observer.observe(title);
      observer.observe(preview);
      return () => observer.disconnect();
    }, [hasMetaActions, note.htmlAlt, note.textPreview, cardPreviewText]);

    const handleNoteColorChange = useCallback(
      (color: NoteColor) => {
        setLocalColor(color);
        const stickyEl = colorBtnRef.current?.closest(".note-shell")?.querySelector(".sticky-note");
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
        if (!isTopNote) onBringToFront(note._id);
        if (clickOpens(event)) openModal();
      },
      [isTopNote, onBringToFront, note._id, openModal],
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
        } else if (event.key === " " && !focusCameFromPointer()) {
          event.preventDefault();
          event.stopPropagation();
          toggleNoteSelection(note._id);
        } else if ((event.key === "Delete" || event.key === "Backspace") && !isSelected) {
          // The board deletes a selection as a whole.
          event.preventDefault();
          event.stopPropagation();
          onTrash(note._id);
        } else if (event.key.toLowerCase() === "p" && !event.metaKey && !event.ctrlKey) {
          event.preventDefault();
          event.stopPropagation();
          setShowColorPicker(true);
        }
      },
      [note._id, isSelected, onTrash, openModal, toggleNoteSelection],
    );

    return (
      <div
        className={wrapperClassName}
        data-item={item}
        data-color={localColor}
        data-variant={noteVariant(note._id)}
        aria-hidden={isHidden || undefined}
        onKeyDown={handleKeyDown}
        tabIndex={isHidden ? -1 : 0}
        role="group"
        aria-label={`Sticky note, ${colorLabel}. ${note.title || DEFAULT_NOTE_TITLE}. ${cardPreviewText ? `Content: ${cardPreviewText}. ` : ""}Press Enter to edit, Space to select, or Delete to remove.`}
      >
        <div
          className={cardClassName}
          style={cardStyle}
          onClick={handleClick}
          onDoubleClick={openModal}
        >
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
                {(cardPreviewText || cardPreviewHtml || item === "checklist") &&
                  item !== "color" && (
                    <NotePreview
                      description={note.description}
                      item={item}
                      text={cardPreviewText}
                      html={cardPreviewHtml}
                    />
                  )}
                {!cardPreviewText && !cardPreviewHtml && note.title === DEFAULT_NOTE_TITLE && (
                  <p className="text-sm leading-6 text-muted-foreground">
                    Double-click to write something down.
                  </p>
                )}
              </div>
            </Skin>
            {showMetaActions && (
              <div
                className="mt-2 flex flex-wrap gap-1"
                onPointerDown={stopPropagation}
                onClick={(event) => event.stopPropagation()}
                onDoubleClick={(event) => event.stopPropagation()}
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
        </div>
        <CardToolbar
          note={note}
          noun="note"
          trashLabel="Move to trash"
          isSelected={isSelected}
          onTrash={onTrash}
        >
          <button
            ref={colorBtnRef}
            type="button"
            className="notebook-tool"
            onClick={() => setShowColorPicker(!showColorPicker)}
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
                    // The button is hidden on a selected card, so anchor to the note.
                    const button = colorBtnRef.current;
                    const rect = button?.offsetParent
                      ? button.getBoundingClientRect()
                      : button?.closest(".note-shell")?.getBoundingClientRect();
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
        </CardToolbar>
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

const NotePreview = React.memo(function NotePreview({
  description,
  item,
  text,
  html,
}: {
  description?: string;
  item: Item;
  text: string;
  html: string;
}) {
  // A new wrapper makes React replace every preview node even when a rename
  // leaves the HTML unchanged. Compare the result because titles can hide a line.
  const markup = useMemo(() => ({ __html: html }), [html]);
  if (item === "code") return <pre>{text}</pre>;
  if (item === "checklist") {
    const structured = checklistItemsFromHtml(description ?? "");
    if (structured) {
      return (
        <ul className="task-preview">
          {structured.map((entry, index) => (
            <li key={index}>
              <span>{entry.checked ? <IconCheck size={15} /> : null}</span>
              {entry.label}
            </li>
          ))}
        </ul>
      );
    }
    const checks = Array.from((description ?? "").matchAll(/data-checked=["'](true|false)["']/gi));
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
      dangerouslySetInnerHTML={markup}
    />
  );
});
