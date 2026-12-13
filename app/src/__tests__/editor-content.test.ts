import { afterEach, beforeEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  editorHtml,
  editorText,
  liveEditor,
  noteParseOptions,
} from "../components/notes/editor-content";

// ProseMirror and Tiptap serialize HTML through `window.document` and `document`.
const DOM_GLOBALS = ["window", "document"] as const;
let saved: (PropertyDescriptor | undefined)[] = [];
let domWindow: Window;
beforeEach(() => {
  saved = DOM_GLOBALS.map((key) => Object.getOwnPropertyDescriptor(globalThis, key));
  domWindow = new Window({ url: "https://nook.test/" });
  const values = { window: domWindow, document: domWindow.document };
  for (const key of DOM_GLOBALS) {
    Object.defineProperty(globalThis, key, { configurable: true, value: values[key] });
  }
});
afterEach(async () => {
  DOM_GLOBALS.forEach((key, index) => {
    const descriptor = saved[index];
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  });
  await domWindow.happyDOM.close();
});

propTest(
  "opening a saved note preserves spaces inside paragraphs",
  { seed: 37, maxRuns: 12 },
  property(gen.int(1, 8), (spaces) => {
    const text = `${" ".repeat(spaces)}Sửa 11Hồ 7`;
    const html = `<p>${text}</p>`;
    const editor = new Editor({
      extensions: [StarterKit],
      content: html,
      parseOptions: noteParseOptions,
      injectCSS: false,
    });
    try {
      expect(editorHtml(editor), "unchanged body").toBe(html);
    } finally {
      editor.destroy();
    }
    // PBT_REPLAY=tpbt1_VFBCVAEAiNRhpJvmebQBAAgAAQAAAdysvFM
  }).example([1]),
);

// The note modal reads the last content after React replaces or unmounts the
// editor. Tiptap 3.30+ clears `editor.schema` on destroy, so `getHTML()` throws.
test("a destroyed editor still yields its last HTML and text", () => {
  const editor = new Editor({
    extensions: [StarterKit],
    content: {
      type: "doc",
      content: ["first", "second"].map((text) => ({
        type: "paragraph",
        content: [{ type: "text", text }],
      })),
    },
    injectCSS: false,
  });
  editor.destroy();
  expect(() => editor.getHTML()).toThrow();
  expect(editorHtml(editor)).toBe("<p>first</p><p>second</p>");
  expect(editorText(editor)).toBe("first\n\nsecond");
  expect(liveEditor(editor)).toBeNull();
  expect(liveEditor(null)).toBeNull();
});
