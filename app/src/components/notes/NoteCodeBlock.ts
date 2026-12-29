import CodeBlock from "@tiptap/extension-code-block";
import { diagramImage } from "./mermaid";

export const NoteCodeBlock = CodeBlock.extend({
  addNodeView() {
    return ({ node }) => {
      const pre = document.createElement("pre");
      const contentDOM = document.createElement("code");
      pre.append(contentDOM);
      if (node.attrs.language !== "mermaid") return { dom: pre, contentDOM };

      const dom = document.createElement("div");
      dom.className = "diagram-block";
      const preview = document.createElement("div");
      preview.contentEditable = "false";
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.textContent = "Show source";
      toggle.hidden = true;
      toggle.contentEditable = "false";
      toggle.onclick = () => {
        pre.hidden = !pre.hidden;
        toggle.textContent = pre.hidden ? "Show source" : "Hide source";
        toggle.setAttribute("aria-expanded", String(!pre.hidden));
      };
      dom.append(preview, toggle, pre);

      let revision = 0;
      let timer: ReturnType<typeof setTimeout>;
      async function draw(source: string, version: number) {
        const image = await diagramImage(source);
        if (version !== revision) return;
        preview.replaceChildren(image ?? "Cannot draw this diagram. Check the Mermaid source.");
        if (version === 0 || !image) pre.hidden = Boolean(image);
        toggle.hidden = !image;
        toggle.textContent = pre.hidden ? "Show source" : "Hide source";
        toggle.setAttribute("aria-expanded", String(!pre.hidden));
      }
      void draw(node.textContent, revision);
      return {
        dom,
        contentDOM,
        stopEvent: (event) => event.target === toggle,
        ignoreMutation: (mutation) =>
          mutation.type !== "selection" && !contentDOM.contains(mutation.target),
        update(next) {
          if (!node.sameMarkup(next)) return false;
          clearTimeout(timer);
          const version = ++revision;
          timer = setTimeout(() => void draw(next.textContent, version), 250);
          return true;
        },
        destroy() {
          revision++;
          clearTimeout(timer);
        },
      };
    };
  },
});
