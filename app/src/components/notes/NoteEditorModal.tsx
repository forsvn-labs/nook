import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import type { NoteData, NoteUpdates } from "@/lib/note-context";
import { useNoteContext } from "@/lib/note-context";
import {
  IconCheck,
  IconX,
  IconCopy,
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconMarkdown,
  IconTrash,
  IconDownload,
} from "@tabler/icons-react";
import { cn, stripHtml, htmlToMarkdown } from "@/lib/utils";
import {
  EDITOR_FOCUSABLE_SELECTOR,
  FLOATING_SURFACE_SELECTOR,
  draftDescriptionForSave,
  planNoteSave,
  resolveDismissal,
} from "@/lib/note-editor-policy";
import { descriptionExceedsLimit, NOTE_TOO_LONG_MESSAGE } from "../../../shared/note-limits";
import { FLAT_BUTTON_CHROME, MUTED_BUTTON_CHROME } from "./editor-surfaces";
import { RichTextEditor } from "./RichTextEditor";
import { editorHtml, editorText, liveEditor } from "./editor-content";
import { NoteColorMenu } from "./NoteColorPicker";
import { Button } from "@/components/ui/button";
import { useDebounceTimer } from "@/hooks/use-debounce-timer";
import { useCopyFeedback } from "@/hooks/use-copy-feedback";
import { sanitizeHtml } from "@/lib/ingest/html";
import { handleMutationError } from "@/lib/mutation-error";
import { saveCardToFile } from "@/lib/card-export";
import { flushStorageWrites } from "@/lib/pending-storage";
import { GUEST_BOARD_ID } from "@/lib/guest-store";
import { addToast } from "@/lib/toast-store";
import { canvasHistory } from "@/lib/canvas-history";
import type { Editor } from "@tiptap/react";
import type { NoteColor } from "@/lib/constants";
import { parseNoteColor } from "@/lib/constants";

function CopyButton({
  copied,
  onClick,
  icon,
  label,
  title,
}: {
  copied: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  title: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="default"
      className={cn(
        "h-11 px-3 text-sm",
        FLAT_BUTTON_CHROME,
        MUTED_BUTTON_CHROME,
        copied && "text-[var(--green-700)] hover:text-[var(--green-700)]",
      )}
      onClick={onClick}
      title={title}
      aria-label={title}
    >
      {copied ? <IconCheck className="h-4 w-4 text-[var(--green-700)]" aria-hidden /> : icon}
      <span className="hidden sm:inline">{copied ? "Copied" : label}</span>
    </Button>
  );
}

interface NoteEditorModalProps {
  note: NoteData;
  isOpen: boolean;
  onClose: () => void;
}

type SaveStatus = "idle" | "saving" | "saved" | "error" | "too-long";

const STATUS_LABEL: Record<Exclude<SaveStatus, "idle">, string> = {
  saving: "Saving…",
  saved: "Saved",
  error: "Not saved — try again",
  "too-long": "Too long to save",
};

export function NoteEditorModal({ note, isOpen, onClose }: NoteEditorModalProps) {
  const {
    actions: { updateNote, trashNote, restoreNote },
  } = useNoteContext();

  const [modalTitle, setModalTitle] = useState(note.title);
  const modalDescriptionRef = useRef(note.description || "");
  const [modalDescriptionForEditor, setModalDescriptionForEditor] = useState(
    note.description || "",
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<SaveStatus>("idle");
  const [debouncedWordCount, setDebouncedWordCount] = useState(0);
  const [debouncedCharCount, setDebouncedCharCount] = useState(0);

  const modalTitleInputRef = useRef<HTMLInputElement>(null);
  const modalPanelRef = useRef<HTMLDivElement>(null);
  const returnFocusToRef = useRef<HTMLElement | null>(null);
  const editorInstanceRef = useRef<Editor | null>(null);
  const prevOpenRef = useRef(false);
  const saveInFlightRef = useRef(false);
  const pendingCloseRef = useRef(false);
  const lastSavedRef = useRef({ title: note.title, description: note.description || "" });
  const editorDirtyRef = useRef(false);
  const tooLongWarnedRef = useRef(false);
  const requestCloseRef = useRef<(() => Promise<void>) | null>(null);

  const autoSaveTimer = useDebounceTimer();
  const autoSaveStatusTimer = useDebounceTimer();
  const titleAutoSaveTimer = useDebounceTimer();
  const statsTimer = useDebounceTimer();

  const { copied: isCopied, copy: copyText } = useCopyFeedback();
  const { copied: isMdCopied, copy: copyMarkdown } = useCopyFeedback();

  const [localColor, setLocalColor] = useState<NoteColor>(parseNoteColor(note.color));

  const creationDate = useMemo(() => {
    const d = new Date(note._creationTime);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }, [note._creationTime]);

  const saveShortcut = useMemo(
    () =>
      typeof navigator !== "undefined" && navigator.platform.includes("Mac") ? "⌘S" : "Ctrl S",
    [],
  );

  // Sync state only when modal first opens (not on every external note change)
  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (justOpened) {
      setModalTitle(note.title);
      const clean = sanitizeHtml(note.description || "");
      modalDescriptionRef.current = clean;
      setModalDescriptionForEditor(clean);
      setIsExpanded(false);
      setAutoSaveStatus("idle");
      setLocalColor(parseNoteColor(note.color));
      lastSavedRef.current = { title: note.title, description: clean };
      editorDirtyRef.current = false;
      tooLongWarnedRef.current = false;
      pendingCloseRef.current = false;
      saveInFlightRef.current = false;
      const text = note.description ? stripHtml(note.description) : "";
      setDebouncedCharCount(text.length);
      setDebouncedWordCount(text ? text.split(/\s+/).length : 0);
    }
    // note.color is included so localColor resets via setLocalColor
    // when the modal reopens after an external color change.
  }, [isOpen, note.title, note.description, note.color]);

  const persistUpdates = useCallback(
    async (updates: NoteUpdates): Promise<boolean> => {
      if (Object.keys(updates).length === 0) return true;
      if (updates.description !== undefined && descriptionExceedsLimit(updates.description)) {
        // Never send a body that Convex would cut off. Warn once per oversize run.
        setAutoSaveStatus("too-long");
        if (!tooLongWarnedRef.current) {
          tooLongWarnedRef.current = true;
          addToast({ title: NOTE_TOO_LONG_MESSAGE, variant: "error" });
        }
        return false;
      }
      saveInFlightRef.current = true;
      setAutoSaveStatus("saving");
      try {
        await updateNote(note._id, updates);
        if (updates.title !== undefined) lastSavedRef.current.title = updates.title;
        if (updates.description !== undefined) {
          lastSavedRef.current.description = updates.description;
          const editor = editorInstanceRef.current;
          const current = editor
            ? sanitizeHtml(editorHtml(editor) ?? modalDescriptionRef.current)
            : modalDescriptionRef.current;
          if (current === updates.description) editorDirtyRef.current = false;
        }
        tooLongWarnedRef.current = false;
        setAutoSaveStatus("saved");
        autoSaveStatusTimer.set(() => setAutoSaveStatus("idle"), 3000);
        return true;
      } catch (error) {
        setAutoSaveStatus("error");
        handleMutationError(
          error instanceof Error ? error : { message: "This note didn't save." },
          "This note didn't save. Your draft is still open — try again.",
        );
        return false;
      } finally {
        saveInFlightRef.current = false;
        if (pendingCloseRef.current && !saveInFlightRef.current) {
          pendingCloseRef.current = false;
          void requestCloseRef.current?.();
        }
      }
    },
    [note._id, updateNote, autoSaveStatusTimer],
  );

  const requestClose = useCallback(async () => {
    autoSaveTimer.clear();
    titleAutoSaveTimer.clear();

    const draftDescription = draftDescriptionForSave({
      editorDirty: editorDirtyRef.current,
      editorHtml: editorHtml(editorInstanceRef.current),
      modalDescription: modalDescriptionRef.current,
      savedDescription: lastSavedRef.current.description,
    });
    const plan = planNoteSave({
      savedTitle: lastSavedRef.current.title,
      savedDescription: lastSavedRef.current.description,
      draftTitle: modalTitle,
      draftDescription,
    });
    const decision = resolveDismissal({
      saveInFlight: saveInFlightRef.current,
      hasPendingChanges: plan.hasChanges,
    });

    if (decision === "queue-after-save") {
      pendingCloseRef.current = true;
      return;
    }
    if (decision === "close-now") {
      onClose();
      return;
    }
    const saved = await persistUpdates(plan.updates);
    if (saved) onClose();
  }, [modalTitle, persistUpdates, onClose, autoSaveTimer, titleAutoSaveTimer]);

  requestCloseRef.current = requestClose;

  // Guest edits enter a synchronous journal before the async database commit.
  // Lifecycle flush also captures any final editor DOM update.
  const flushGuestDraftRef = useRef(() => {});
  flushGuestDraftRef.current = () => {
    if (note.boardId !== GUEST_BOARD_ID) return;
    const draftDescription = draftDescriptionForSave({
      editorDirty: editorDirtyRef.current,
      editorHtml: editorHtml(editorInstanceRef.current),
      modalDescription: modalDescriptionRef.current,
      savedDescription: lastSavedRef.current.description,
    });
    const plan = planNoteSave({
      savedTitle: lastSavedRef.current.title,
      savedDescription: lastSavedRef.current.description,
      draftTitle: modalTitle,
      draftDescription: editorDirtyRef.current ? sanitizeHtml(draftDescription) : draftDescription,
    });
    const updates = { ...plan.updates };
    // Do not flush a body that the server would reject or truncate.
    if (updates.description !== undefined && descriptionExceedsLimit(updates.description)) {
      delete updates.description;
    }
    if (Object.keys(updates).length > 0)
      void updateNote(note._id, updates).catch((error) => {
        handleMutationError(error instanceof Error ? error : { message: "This note didn't save." });
      });
    flushStorageWrites();
  };
  useEffect(() => {
    if (note.boardId !== GUEST_BOARD_ID) return;
    const save = () => flushGuestDraftRef.current();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") save();
    };
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      save();
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [note._id, note.boardId]);

  useEffect(() => {
    if (!isOpen) return;

    returnFocusToRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusFrame = requestAnimationFrame(() => {
      // Opening work can run after the user has already selected a field.
      // Do not redirect their next keystroke from the title into the body.
      if (modalPanelRef.current?.contains(document.activeElement)) return;
      if (!modalTitle.trim()) {
        modalTitleInputRef.current?.focus();
      } else {
        // Tiptap's focus command queues a second frame that can steal focus
        // after the user selects the title. Apply the selection in this frame.
        const editor = liveEditor(editorInstanceRef.current);
        if (editor) {
          editor.commands.setTextSelection(0);
          editor.view.focus();
        } else {
          modalPanelRef.current?.focus({ preventScroll: true });
        }
      }
    });

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !modalPanelRef.current) return;
      if (event.target instanceof Element && event.target.closest(FLOATING_SURFACE_SELECTOR))
        return;
      const focusables = Array.from(
        modalPanelRef.current.querySelectorAll<HTMLElement>(EDITOR_FOCUSABLE_SELECTOR),
      ).filter(
        (element) => !element.hasAttribute("disabled") && element.getClientRects().length > 0,
      );
      if (focusables.length === 0) {
        event.preventDefault();
        modalPanelRef.current.focus({ preventScroll: true });
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (!active || !modalPanelRef.current.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleSaveShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void requestCloseRef.current?.();
      }
    };

    // Escape closes the note even when a click moved focus out of the panel.
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest(FLOATING_SURFACE_SELECTOR))
        return;
      event.preventDefault();
      void requestCloseRef.current?.();
    };

    document.addEventListener("keydown", handleEscape);
    document.addEventListener("keydown", trapFocus);
    document.addEventListener("keydown", handleSaveShortcut);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("keydown", trapFocus);
      document.removeEventListener("keydown", handleSaveShortcut);
      document.body.style.overflow = previousOverflow;
      const target = returnFocusToRef.current;
      if (target && document.contains(target)) target.focus({ preventScroll: true });
    };
    // Capture the opener and initial draft only when the modal opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleDescChange = useCallback(() => {
    editorDirtyRef.current = true;
    setAutoSaveStatus("saving");

    statsTimer.set(() => {
      const text = editorText(editorInstanceRef.current)?.trim() || "";
      setDebouncedCharCount(text.length);
      setDebouncedWordCount(text ? text.split(/\s+/).length : 0);
    }, 500);

    const saveDescription = () => {
      const html = sanitizeHtml(
        editorHtml(editorInstanceRef.current) ?? modalDescriptionRef.current,
      );
      modalDescriptionRef.current = html;
      if (html !== lastSavedRef.current.description) {
        void persistUpdates({ description: html });
      } else {
        setAutoSaveStatus("idle");
      }
    };
    if (note.boardId === GUEST_BOARD_ID) saveDescription();
    else autoSaveTimer.set(saveDescription, 3000);
  }, [persistUpdates, autoSaveTimer, statsTimer, note.boardId]);

  const handleTitleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      setModalTitle(val);
      const saveTitle = () => {
        const trimmed = val.trim();
        if (trimmed && trimmed !== lastSavedRef.current.title) {
          void persistUpdates({ title: trimmed });
        }
      };
      if (note.boardId === GUEST_BOARD_ID) saveTitle();
      else titleAutoSaveTimer.set(saveTitle, 3000);
    },
    [persistUpdates, titleAutoSaveTimer, note.boardId],
  );

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      void requestCloseRef.current?.();
    }
  }, []);

  const handleCopy = useCallback(() => {
    const text = editorText(editorInstanceRef.current) || stripHtml(modalDescriptionRef.current);
    copyText(text);
  }, [copyText]);

  const handleCopyMarkdown = useCallback(() => {
    const html = editorHtml(editorInstanceRef.current) ?? modalDescriptionRef.current;
    const md = htmlToMarkdown(html);
    copyMarkdown(md);
  }, [copyMarkdown]);

  const handleSaveFile = useCallback(() => {
    const html = editorHtml(editorInstanceRef.current) ?? modalDescriptionRef.current;
    const ok = saveCardToFile(
      {
        ...note,
        title: modalTitle,
        description: html,
        kind: "note",
      },
      null,
    );
    if (ok) addToast({ title: "saved", variant: "success" });
    else addToast({ title: "couldn't save just now", variant: "warning" });
  }, [modalTitle, note]);

  const handleColorChange = useCallback(
    (color: NoteColor) => {
      setLocalColor(color);
      void updateNote(note._id, { color }).catch((error) =>
        handleMutationError(
          error instanceof Error ? error : { message: "Couldn't recolor that note." },
        ),
      );
    },
    [note._id, updateNote],
  );

  const returnCaretToEditor = useCallback(() => {
    liveEditor(editorInstanceRef.current)?.commands.focus();
  }, []);

  const handleTrash = useCallback(async () => {
    try {
      await trashNote(note._id);
      const entry = {
        label: "delete",
        undo: () => restoreNote(note._id),
        redo: () => trashNote(note._id),
      };
      canvasHistory.push(entry);
      addToast({
        title: "card deleted",
        variant: "default",
        action: {
          label: "undo",
          onClick: () =>
            void canvasHistory
              .undoEntry(entry)
              .catch((error) => handleMutationError(error, "Couldn't restore that card.")),
        },
      });
      onClose();
    } catch (error) {
      handleMutationError(
        error instanceof Error ? error : { message: "Couldn't delete that note." },
        "We couldn't delete that note. Try again.",
      );
    }
  }, [note._id, trashNote, restoreNote, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="scrim note-edit-popup fixed inset-0 z-50 flex items-center justify-center bg-[var(--scrim)] sm:p-6"
      onClick={() => void requestClose()}
    >
      <div
        ref={modalPanelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="note-editor-heading"
        data-color={localColor}
        tabIndex={-1}
        className={cn(
          "modal-panel note-editor flex h-dvh w-full flex-col overflow-hidden overscroll-contain bg-card shadow-xl transition-[width,height,max-width] duration-200",
          "border-0 sm:h-[min(720px,calc(100dvh-3rem))] sm:rounded-[var(--radius-xl)] sm:border-2 sm:border-border",
          isExpanded ? "sm:h-[calc(100dvh-3rem)] sm:max-w-6xl" : "sm:max-w-[880px]",
        )}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <header className="shrink-0 border-b-2 border-border px-3 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="min-w-0 flex-1">
              <input
                ref={modalTitleInputRef}
                type="text"
                value={modalTitle}
                onChange={handleTitleChange}
                className="w-full bg-transparent font-[family-name:var(--font-display)] text-xl font-medium leading-tight text-foreground placeholder:text-muted-foreground sm:text-2xl"
                placeholder="Untitled note"
                aria-label="Note title"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    liveEditor(editorInstanceRef.current)?.commands.focus();
                  }
                }}
              />
              <div className="mt-1 flex min-h-4 items-center gap-2 text-xs text-muted-foreground">
                <span>{creationDate}</span>
                <span aria-live="polite" role="status" className="flex min-h-4 items-center gap-1">
                  {autoSaveStatus !== "idle" && (
                    <>
                      <span className="h-3 w-[1.5px] bg-border" aria-hidden />
                      {autoSaveStatus === "saved" && (
                        <IconCheck className="h-3.5 w-3.5 text-[var(--green-700)]" aria-hidden />
                      )}
                      <span
                        className={
                          autoSaveStatus === "error" || autoSaveStatus === "too-long"
                            ? "text-destructive"
                            : undefined
                        }
                      >
                        {STATUS_LABEL[autoSaveStatus]}
                      </span>
                    </>
                  )}
                </span>
              </div>
            </div>

            <NoteColorMenu
              currentColor={localColor}
              onChange={handleColorChange}
              onClosed={returnCaretToEditor}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                "hidden shrink-0 sm:inline-flex",
                FLAT_BUTTON_CHROME,
                MUTED_BUTTON_CHROME,
              )}
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-label={isExpanded ? "Collapse writing area" : "Expand writing area"}
              title={isExpanded ? "Collapse writing area" : "Expand writing area"}
            >
              {isExpanded ? (
                <IconArrowsMinimize className="h-5 w-5" />
              ) : (
                <IconArrowsMaximize className="h-5 w-5" />
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn("shrink-0", FLAT_BUTTON_CHROME, MUTED_BUTTON_CHROME)}
              onClick={() => void requestClose()}
              aria-label="Save and close note"
            >
              <IconX className="h-5 w-5" />
            </Button>
          </div>
        </header>
        <h2 id="note-editor-heading" className="sr-only">
          Edit note
        </h2>

        <div className="min-h-0 flex-1">
          <RichTextEditor
            content={modalDescriptionForEditor}
            placeholder="Write your note…"
            onUpdate={handleDescChange}
            editorRef={editorInstanceRef}
          />
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-border bg-card px-3 py-3 text-xs text-muted-foreground sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="default"
              className={cn(
                "h-11 px-3 text-sm text-destructive hover:bg-muted hover:text-destructive",
                FLAT_BUTTON_CHROME,
              )}
              onClick={() => void handleTrash()}
              title="Move to trash"
              aria-label="Move note to trash"
            >
              <IconTrash className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Trash</span>
            </Button>

            {debouncedWordCount >= 10 && (
              <span className="hidden whitespace-nowrap sm:inline">
                {debouncedWordCount} words · {debouncedCharCount} characters
              </span>
            )}
          </div>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <CopyButton
              copied={isCopied}
              onClick={handleCopy}
              icon={<IconCopy className="h-4 w-4" aria-hidden />}
              label="Copy"
              title="Copy as plain text"
            />
            <CopyButton
              copied={isMdCopied}
              onClick={handleCopyMarkdown}
              icon={<IconMarkdown className="h-4 w-4" aria-hidden />}
              label="Markdown"
              title="Copy as Markdown"
            />
            <Button
              type="button"
              variant="ghost"
              size="default"
              className={cn("h-11 px-3 text-sm", FLAT_BUTTON_CHROME, MUTED_BUTTON_CHROME)}
              onClick={handleSaveFile}
              title="Save as a markdown file"
              aria-label="Save as a markdown file"
            >
              <IconDownload className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Save</span>
            </Button>
            <span className="hidden items-center text-[11px] text-muted-foreground lg:inline">
              <kbd>{saveShortcut}</kbd>
            </span>
            <Button
              type="button"
              onClick={() => void requestClose()}
              size="default"
              className="h-11 px-5 text-sm"
            >
              {autoSaveStatus === "saving" ? "Saving…" : "Done"}
            </Button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
