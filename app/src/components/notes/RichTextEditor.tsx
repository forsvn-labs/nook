import React, { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { editorHtml, liveEditor, noteParseOptions } from "./editor-content";
import { TableKit } from "@tiptap/extension-table";
import { NoteCodeBlock } from "./NoteCodeBlock";
import { guessText } from "@/lib/ingest/guess";
import { markdownToHtml } from "@/lib/ingest/html";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBlockquote,
  IconBold,
  IconCheck,
  IconChevronDown,
  IconCode,
  IconItalic,
  IconLink,
  IconLinkOff,
  IconList,
  IconListCheck,
  IconListNumbers,
  IconMinus,
  IconStrikethrough,
  IconUnderline,
  IconX,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { validateLinkUrl } from "@/lib/note-editor-policy";
import {
  EDITOR_ICON_PROPS,
  FLAT_BUTTON_CHROME,
  FLOATING_SURFACE_CLASS,
  MENU_TRIGGER_ACTIVE,
  MoreFormattingMark,
  MUTED_BUTTON_CHROME,
  floatingSurfaceProps,
} from "./editor-surfaces";

interface RichTextEditorProps {
  content: string;
  placeholder?: string;
  onUpdate: () => void;
  editorRef?: React.MutableRefObject<Editor | null>;
}

interface PrimaryMarkConfig {
  mark: string;
  title: string;
  Icon: (props: { className?: string; strokeWidth?: number }) => React.ReactNode;
  toggle: (editor: Editor) => void;
}

const PRIMARY_MARKS: PrimaryMarkConfig[] = [
  {
    mark: "bold",
    title: "Bold",
    Icon: IconBold,
    toggle: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    mark: "italic",
    title: "Italic",
    Icon: IconItalic,
    toggle: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    mark: "underline",
    title: "Underline",
    Icon: IconUnderline,
    toggle: (editor) => editor.chain().focus().toggleUnderline().run(),
  },
];

const preventDefault = (event: React.MouseEvent) => event.preventDefault();

function ToolbarButton({
  active = false,
  label,
  disabled = false,
  onClick,
  children,
}: {
  active?: boolean;
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn(
        "editor-toolbar-button h-11 w-11 shrink-0",
        FLAT_BUTTON_CHROME,
        MUTED_BUTTON_CHROME,
        active && MENU_TRIGGER_ACTIVE,
      )}
      onMouseDown={preventDefault}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active || undefined}
      title={label}
    >
      {children}
    </Button>
  );
}

const LINK_ERROR_ID = "link-url-error";

function LinkPopover({
  initialUrl,
  onSubmit,
  onCancel,
}: {
  initialUrl: string;
  onSubmit: (url: string) => void;
  onCancel: () => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const submit = () => {
    const result = validateLinkUrl(url);
    if (result.status === "valid") {
      onSubmit(result.url);
      return;
    }
    if (result.reason === "empty") {
      onSubmit("");
      return;
    }
    setError("Use a link that starts with http:// or https://");
  };

  return (
    <div
      className={cn(
        "absolute left-0 top-full mt-2 flex flex-wrap items-center gap-2",
        FLOATING_SURFACE_CLASS,
        "bg-popover p-2",
      )}
      {...floatingSurfaceProps}
      onClick={(event) => event.stopPropagation()}
    >
      <Input
        ref={inputRef}
        type="url"
        value={url}
        onChange={(event) => {
          setUrl(event.target.value);
          setError(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            submit();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onCancel();
          }
        }}
        placeholder="https://example.com"
        className="w-56 text-sm sm:w-64"
        aria-label="Link URL"
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? LINK_ERROR_ID : undefined}
      />
      <Button type="button" size="icon" onClick={submit} aria-label="Apply link">
        <IconCheck {...EDITOR_ICON_PROPS} />
      </Button>
      <Button type="button" variant="ghost" size="icon" onClick={onCancel} aria-label="Cancel link">
        <IconX {...EDITOR_ICON_PROPS} />
      </Button>
      {error && (
        <p id={LINK_ERROR_ID} role="alert" className="w-full px-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function RichTextEditor({ content, placeholder, onUpdate, editorRef }: RichTextEditorProps) {
  const [showLinkPopover, setShowLinkPopover] = useState(false);
  const onUpdateRef = useRef(onUpdate);

  onUpdateRef.current = onUpdate;

  const editor: Editor | null = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        bulletList: { keepMarks: true },
        orderedList: { keepMarks: true },
        link: {
          openOnClick: false,
          HTMLAttributes: { class: "editor-link" },
        },
      }),
      Placeholder.configure({ placeholder: placeholder || "Write something…" }),
      NoteCodeBlock,
      TableKit,
      Typography,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content,
    parseOptions: noteParseOptions,
    editorProps: {
      // Tiptap 3.3x gives the editable area role="textbox", which needs a name.
      attributes: { class: "prose-editor", "aria-label": "Note text", "aria-multiline": "true" },
      handlePaste: (view, event) => {
        const data = event.clipboardData;
        const text = data?.getData("text/plain");
        if (!text || view.state.selection.$from.parent.type.spec.code) return false;
        if (
          guessText(text).kind !== "markdown" ||
          data?.getData("text/html").includes("data-pm-slice")
        )
          return false;
        return editor?.commands.insertContent(markdownToHtml(text)) ?? false;
      },
      handleKeyDown: (_view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "k") {
          event.preventDefault();
          setShowLinkPopover(true);
          return true;
        }
        return false;
      },
    },
    onUpdate: () => onUpdateRef.current(),
  });

  useEffect(() => {
    if (editorRef) editorRef.current = editor;
  }, [editor, editorRef]);

  useEffect(() => {
    const live = liveEditor(editor);
    if (live && content !== editorHtml(live))
      live.commands.setContent(content, { parseOptions: noteParseOptions, emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);

  const restoreCaret = useCallback(() => {
    liveEditor(editor)?.commands.focus();
  }, [editor]);

  const handleLinkSubmit = useCallback(
    (url: string) => {
      if (!editor) return;
      setShowLinkPopover(false);
      if (!url) {
        editor.chain().focus().extendMarkRange("link").unsetLink().run();
        return;
      }
      editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    },
    [editor],
  );

  const handleLinkCancel = useCallback(() => {
    setShowLinkPopover(false);
    liveEditor(editor)?.commands.focus();
  }, [editor]);

  if (!editor) return null;

  const headingLabel = editor.isActive("heading", { level: 1 })
    ? "H1"
    : editor.isActive("heading", { level: 2 })
      ? "H2"
      : editor.isActive("heading", { level: 3 })
        ? "H3"
        : "Aa";

  return (
    <div className="rich-text-editor flex h-full min-h-0 flex-col overflow-hidden bg-card">
      <div
        className="scrollbar-hide flex shrink-0 items-center gap-2 overflow-x-auto border-b-2 border-border bg-card px-2 py-2 sm:px-3"
        role="toolbar"
        aria-label="Text formatting"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className={cn(
                "h-11 shrink-0 gap-1.5 px-3 text-sm",
                FLAT_BUTTON_CHROME,
                MUTED_BUTTON_CHROME,
                editor.isActive("heading") && MENU_TRIGGER_ACTIVE,
              )}
              aria-label="Text style"
              title="Text style"
            >
              <span className="min-w-5 text-center font-semibold">{headingLabel}</span>
              <IconChevronDown className="h-4 w-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className={`${FLOATING_SURFACE_CLASS} w-48`}
            {...floatingSurfaceProps}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              restoreCaret();
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
              Text style
            </DropdownMenuLabel>
            <DropdownMenuItem
              onSelect={() => editor.chain().setParagraph().run()}
              className={cn("min-h-11", !editor.isActive("heading") && "bg-muted")}
            >
              Normal text
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => editor.chain().toggleHeading({ level: 1 }).run()}
              className={cn(
                "min-h-11 font-[family-name:var(--font-display)] text-lg",
                editor.isActive("heading", { level: 1 }) && "bg-muted",
              )}
            >
              Heading 1
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => editor.chain().toggleHeading({ level: 2 }).run()}
              className={cn(
                "min-h-11 font-[family-name:var(--font-display)] text-base",
                editor.isActive("heading", { level: 2 }) && "bg-muted",
              )}
            >
              Heading 2
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => editor.chain().toggleHeading({ level: 3 }).run()}
              className={cn(
                "min-h-11 font-medium",
                editor.isActive("heading", { level: 3 }) && "bg-muted",
              )}
            >
              Heading 3
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <span className="h-6 w-[1.5px] shrink-0 bg-border" aria-hidden />

        {PRIMARY_MARKS.map(({ mark, title, Icon, toggle }) => (
          <ToolbarButton
            key={mark}
            label={title}
            active={editor.isActive(mark)}
            onClick={() => toggle(editor)}
          >
            <Icon {...EDITOR_ICON_PROPS} />
          </ToolbarButton>
        ))}

        <div className="relative shrink-0">
          <ToolbarButton
            label={editor.isActive("link") ? "Remove link" : "Add link"}
            active={editor.isActive("link") || showLinkPopover}
            onClick={() => {
              if (editor.isActive("link")) editor.chain().focus().unsetLink().run();
              else setShowLinkPopover(true);
            }}
          >
            {editor.isActive("link") ? (
              <IconLinkOff {...EDITOR_ICON_PROPS} />
            ) : (
              <IconLink {...EDITOR_ICON_PROPS} />
            )}
          </ToolbarButton>
          {showLinkPopover && (
            <LinkPopover
              initialUrl={editor.getAttributes("link").href || ""}
              onSubmit={handleLinkSubmit}
              onCancel={handleLinkCancel}
            />
          )}
        </div>

        <span className="h-6 w-[1.5px] shrink-0 bg-border" aria-hidden />

        <ToolbarButton
          label="Bullet list"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <IconList {...EDITOR_ICON_PROPS} />
        </ToolbarButton>
        <ToolbarButton
          label="Checklist"
          active={editor.isActive("taskList")}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
        >
          <IconListCheck {...EDITOR_ICON_PROPS} />
        </ToolbarButton>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                "editor-toolbar-button h-11 w-11 shrink-0",
                FLAT_BUTTON_CHROME,
                MUTED_BUTTON_CHROME,
              )}
              aria-label="More formatting"
              title="More formatting"
            >
              <MoreFormattingMark />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className={`${FLOATING_SURFACE_CLASS} w-52`}
            {...floatingSurfaceProps}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              restoreCaret();
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
              More formatting
            </DropdownMenuLabel>
            <DropdownMenuCheckboxItem
              checked={editor.isActive("strike")}
              onCheckedChange={() => editor.chain().toggleStrike().run()}
              onSelect={(event) => event.preventDefault()}
              className="min-h-11"
            >
              <span className="flex items-center gap-2">
                <IconStrikethrough className="h-4 w-4" aria-hidden />
                Strikethrough
              </span>
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={editor.isActive("code")}
              onCheckedChange={() => editor.chain().toggleCode().run()}
              onSelect={(event) => event.preventDefault()}
              className="min-h-11"
            >
              <span className="flex items-center gap-2">
                <IconCode className="h-4 w-4" aria-hidden />
                Inline code
              </span>
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={editor.isActive("orderedList")}
              onCheckedChange={() => editor.chain().toggleOrderedList().run()}
              onSelect={(event) => event.preventDefault()}
              className="min-h-11"
            >
              <span className="flex items-center gap-2">
                <IconListNumbers className="h-4 w-4" aria-hidden />
                Numbered list
              </span>
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={editor.isActive("blockquote")}
              onCheckedChange={() => editor.chain().toggleBlockquote().run()}
              onSelect={(event) => event.preventDefault()}
              className="min-h-11"
            >
              <span className="flex items-center gap-2">
                <IconBlockquote className="h-4 w-4" aria-hidden />
                Blockquote
              </span>
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem
              onSelect={() => editor.chain().setHorizontalRule().run()}
              className="min-h-11"
            >
              <span className="flex items-center gap-2">
                <IconMinus className="h-4 w-4" aria-hidden />
                Divider
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <span className="ml-auto h-6 w-[1.5px] shrink-0 bg-border" aria-hidden />

        <ToolbarButton
          label="Undo"
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        >
          <IconArrowBackUp {...EDITOR_ICON_PROPS} />
        </ToolbarButton>
        <ToolbarButton
          label="Redo"
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        >
          <IconArrowForwardUp {...EDITOR_ICON_PROPS} />
        </ToolbarButton>
      </div>

      <EditorContent editor={editor} className="editor-scroll min-h-0 flex-1 overflow-y-auto" />
    </div>
  );
}
