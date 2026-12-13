import {
  getHTMLFromFragment,
  getText,
  getTextSerializersFromSchema,
  type Editor,
} from "@tiptap/react";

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
