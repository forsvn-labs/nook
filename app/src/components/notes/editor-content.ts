import {
  getHTMLFromFragment,
  getText,
  getTextSerializersFromSchema,
  type Editor,
} from "@tiptap/react";
import { looksLikeMarkdown, markdownToHtml, sanitizeHtml } from "@/lib/ingest";

// A stored paragraph is editor content, not HTML layout whitespace. Reopening
// it to change only the title must preserve indentation and repeated spaces.
export const noteParseOptions = { preserveWhitespace: "full" } as const;

// React can replace or unmount the editor before the note modal reads it.
// Tiptap 3.30+ clears `editor.schema` on destroy, so `getHTML()` and `getText()`
// throw there. The last state survives destroy: serialize it with its own schema.
export function editorHtml(editor: Editor | null | undefined): string | undefined {
  if (!editor) return undefined;
  const { doc } = editor.state;
  return getHTMLFromFragment(doc.content, doc.type.schema);
}

export function editorText(editor: Editor | null | undefined): string | undefined {
  if (!editor) return undefined;
  const { doc } = editor.state;
  return getText(doc, {
    blockSeparator: "\n\n",
    textSerializers: getTextSerializersFromSchema(doc.type.schema),
  });
}

/** The editor while its view is mounted. Commands throw on a destroyed editor. */
export function liveEditor(editor: Editor | null | undefined): Editor | null {
  return editor && !editor.isDestroyed ? editor : null;
}

function isSelectionInCodeBlock(state: Editor["state"]): boolean {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth >= 0; depth--) {
    if ($from.node(depth).type.name === "codeBlock") return true;
  }
  return false;
}

/**
 * When pasting plain text without HTML (and outside a code block), convert
 * Markdown text to sanitized rich HTML and insert it into the Tiptap editor.
 */
export function handleMarkdownPaste(
  editor: Editor | null | undefined,
  clipboardData: Pick<DataTransfer, "getData"> | null | undefined,
): boolean {
  const live = liveEditor(editor);
  if (!live || !clipboardData) return false;
  if (clipboardData.getData("text/html").trim()) return false;
  const plain = clipboardData.getData("text/plain");
  if (!plain.trim()) return false;
  if (isSelectionInCodeBlock(live.state)) return false;
  if (!looksLikeMarkdown(plain)) return false;
  const html = sanitizeHtml(markdownToHtml(plain));
  if (!html) return false;
  const inline = inlineParagraphHtml(html);
  return live.commands.insertContent(inline ?? html, { parseOptions: noteParseOptions });
}

/** A single paragraph pastes inline so it does not split the current paragraph. */
function inlineParagraphHtml(html: string): string | null {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const nodes = Array.from(doc.body.childNodes).filter(
    (node) => node.nodeType !== Node.TEXT_NODE || (node.textContent ?? "").trim() !== "",
  );
  if (nodes.length !== 1) return null;
  const only = nodes[0];
  if (!(only instanceof HTMLElement) || only.tagName !== "P") return null;
  return only.innerHTML;
}
