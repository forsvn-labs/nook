import { chromium, type Page } from "@playwright/test";
import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";
import { resolve, sep } from "node:path";
import type { NoteData } from "../src/lib/note-context";

type Action = {
  kind:
    | "paste"
    | "drop"
    | "drag"
    | "resize"
    | "edit"
    | "delete"
    | "confirm"
    | "restore"
    | "undo"
    | "redo"
    | "save"
    | "theme"
    | "motion"
    | "reload"
    | "twoTabs"
    | "writeBoth"
    | "type";
  text: string;
  index: number;
};
type Step = { canvas: Action };
type State = {
  seen: Action["kind"][];
  before?: Snapshot;
  action?: Action;
  deleted?: NoteData[];
  draft?: { original: string; changed: string; undone: boolean; index: number };
};
const attached = { state: "attached", timeout: 2500 } as const;
const ready = async (page: Page) => {
  await page.waitForSelector("html[data-theme] .canvas-grid", attached);
};

// Queue a readonly transaction behind guest writes. Never flush the app's store.
function committed(page: Page) {
  return page.evaluate(
    () =>
      new Promise<NoteData[]>((resolve, reject) => {
        const open = indexedDB.open("nook-guest-state", 1);
        open.onupgradeneeded = () => open.transaction!.abort();
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("state", "readonly");
          const read = tx.objectStore("state").get("notes");
          // Tear stores prior snapshots as JSON. Compare the same wire shape
          // on both sides: missing optional keys differ from empty strings.
          tx.oncomplete = () =>
            read.result
              ? resolve(JSON.parse(JSON.stringify(read.result.notes)))
              : reject(new Error("Guest state missing"));
          tx.onabort = () => reject(tx.error);
          db.close();
        };
      }),
  );
}
async function observe({ page }: App) {
  return page.evaluate(
    (notes) => {
      // Cards keep their DOM order. CSS z-index alone decides what is on top.
      const shells = Array.from(document.querySelectorAll<HTMLElement>("[data-note-id]")).sort(
        (a, b) => Number(a.style.zIndex) - Number(b.style.zIndex),
      );
      const visible = shells.map((el) => {
        const matrix = new DOMMatrix(el.style.transform);
        return {
          id: el.dataset.noteId,
          title: el.querySelector("h3")?.textContent,
          x: matrix.m41,
          y: matrix.m42,
          width: parseFloat(el.style.width),
          height: parseFloat(el.style.height),
        };
      });
      return {
        notes: notes.filter((n) => !n.trashed).sort((a, b) => a.zIndex - b.zIndex),
        maxZ: Math.max(0, ...notes.map((n) => n.zIndex)),
        visible,
        theme: document.documentElement.dataset.theme,
        reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
        editor: document.querySelector(".tiptap")?.innerHTML ?? null,
      };
    },
    await committed(page),
  );
}
type Snapshot = Awaited<ReturnType<typeof observe>>;

/** The card at a position in the stack, from back to front. */
async function cardAt(page: Page, index: number) {
  const id = await page.locator("[data-note-id]").evaluateAll(
    (cards, at) =>
      cards
        .map((el) => (el instanceof HTMLElement ? el : null))
        .sort((a, b) => Number(a?.style.zIndex) - Number(b?.style.zIndex))
        .at(at)?.dataset.noteId ?? null,
    index,
  );
  return page.locator(id ? `[data-note-id="${id}"]` : "[data-note-id]");
}
async function openEditor(page: Page, index: number) {
  await (await cardAt(page, index)).locator(".note-shell").press("Enter");
}
async function save(page: Page) {
  await page.getByLabel("Note title").press("Escape");
  await page.locator(".tiptap").waitFor({ state: "detached", timeout: 2500 });
}

// Use a Tear local host so each tab has a native clock and BroadcastChannel.
// The virtual Chromium host holds the second tab's editor timers during act.
const root = resolve(import.meta.dir, "../dist");
async function open() {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      const pathname = decodeURIComponent(new URL(req.url).pathname);
      const file = resolve(root, pathname === "/" ? "index.html" : `.${pathname}`);
      if (!file.startsWith(root + sep)) return new Response(null, { status: 403 });
      return new Response(Bun.file(file));
    },
  });
  const browser = await chromium.launch().catch((error) => {
    server.stop(true);
    throw error;
  });
  const close = async () => {
    try {
      await browser.close();
    } finally {
      await server.stop(true);
    }
  };
  try {
    const context = await browser.newContext({
      viewport: { width: 800, height: 600 },
      storageState: {
        cookies: [],
        origins: [
          { origin: server.url.origin, localStorage: [{ name: "nook.theme.asked", value: "1" }] },
        ],
      },
    });
    const page = await context.newPage();
    page.context().setDefaultTimeout(2500);
    await page.goto(server.url.href);
    await ready(page);
    return { page, close };
  } catch (error) {
    await close();
    throw error;
  }
}
type App = Awaited<ReturnType<typeof open>>;
const canvas = host<App, Action, Awaited<ReturnType<typeof perform>>, Snapshot>({
  open,
  observe,
  act: ({ page }, a) => perform(page, a),
  close: (app) => app.close(),
});
async function perform(page: Page, a: Action) {
  const tile = await cardAt(page, a.index);
  switch (a.kind) {
    case "reload": {
      const count = await page.locator("[data-note-id]").count();
      await page.reload({ waitUntil: "commit" });
      await ready(page);
      if (count)
        await page
          .locator("[data-note-id]")
          .nth(count - 1)
          .waitFor(attached);
      break;
    }
    case "paste":
    case "drop":
      await page.evaluate(({ text, kind }) => {
        const data = new DataTransfer();
        data.setData("text/plain", text);
        window.dispatchEvent(
          kind === "paste"
            ? new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true })
            : new DragEvent("drop", {
                dataTransfer: data,
                clientX: 240,
                clientY: 160,
                cancelable: true,
              }),
        );
      }, a);
      await page.getByText(a.text, { exact: true }).first().waitFor(attached);
      break;
    case "theme":
      await page.locator('[aria-label="Board theme"]').dispatchEvent("click");
      await page.locator(`[data-choice="${a.text}"]`).dispatchEvent("click");
      break;
    case "motion":
      await page.emulateMedia({ reducedMotion: a.text === "on" ? "reduce" : "no-preference" });
      break;
    case "drag":
    case "resize":
      await tile.evaluate((el, kind) => {
        const handle = el.querySelector(
          kind === "resize" ? ".card-resize-handle" : ".sticky-note",
        )!;
        for (const type of ["pointerdown", "pointermove", "pointerup"]) {
          handle.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 17,
              button: 0,
              bubbles: true,
              clientX: type === "pointerdown" ? 430 : 454,
              clientY: type === "pointerdown" ? 300 : 316,
            }),
          );
        }
      }, a.kind);
      break;
    case "delete": {
      // An older toast may still offer Undo while the next card animates.
      // Only a new action button signals that this delete has committed.
      const old = await page.evaluateHandle(
        () => new Set(document.querySelectorAll("[data-sonner-toast] [data-action]")),
      );
      try {
        await tile.locator(".note-shell").press("Delete");
        await page.waitForFunction(
          (previous) =>
            Array.from(document.querySelectorAll("[data-sonner-toast] [data-action]")).some(
              (button) => !previous.has(button) && button.textContent === "undo",
            ),
          old,
        );
      } finally {
        await old.dispose();
      }
      break;
    }
    case "confirm":
      await page.getByRole("button", { name: "undo", exact: true }).first().waitFor(attached);
      break;
    case "restore":
      await page.getByRole("button", { name: "undo", exact: true }).first().dispatchEvent("click");
      break;
    case "twoTabs": {
      const id = await (await cardAt(page, 1)).getAttribute("data-note-id");
      const peer = await page.context().newPage();
      await peer.goto(page.url());
      await ready(peer);
      await peer.locator(`[data-note-id="${id}"]`).waitFor(attached);
      await Promise.all([openEditor(page, 0), openEditor(peer, 1)]);
      await Promise.all([page, peer].map((p) => p.locator(".tiptap").waitFor(attached)));
      break;
    }
    case "writeBoth": {
      const peer = page.context().pages()[1];
      try {
        await Promise.all(
          [page, peer].map((p, i) => p.getByLabel("Note title").fill(`${a.text} ${i}`)),
        );
        await Promise.all([save(page), save(peer)]);
        await Promise.all(
          [page, peer].map((p, i) =>
            p
              .getByText(`${a.text} ${1 - i}`, { exact: true })
              .first()
              .waitFor(attached),
          ),
        );
      } catch (error) {
        const views = await Promise.all(
          [page, peer].map((p) => p.locator("[data-note-id] h3").allTextContents()),
        );
        throw new Error(
          `${error}; views ${JSON.stringify(views)}; stored ${JSON.stringify((await committed(page)).map((n) => [n.title, n.description]))}`,
        );
      } finally {
        await peer.close();
      }
      break;
    }
    case "edit":
      await openEditor(page, a.index);
      break;
    case "type": {
      const body = page.locator(".tiptap");
      const original = await body.innerHTML();
      // Always exercise leading whitespace, including on Linux where End
      // moves to the end of a line instead of scrolling the document.
      await body.press("Home");
      await page.keyboard.insertText(a.text);
      return { original, changed: await body.innerHTML() };
    }
    case "undo":
    case "redo":
      await page
        .getByRole("dialog")
        .getByRole("button", { name: a.kind === "undo" ? "Undo" : "Redo", exact: true })
        .dispatchEvent("click");
      break;
    case "save":
      await save(page);
  }
}

export default test<Step, State, { canvas: typeof canvas }>({
  id: "canvas",
  hosts: { canvas },
  maxSteps: 18,
  state: () => ({ seen: [] }),
  choices(w) {
    const s = w.snapshots.canvas;
    const { seen } = w.state;
    // Sample without replacement until every operation has run. Longer local
    // explorations then keep sampling with replacement, including repeated undo.
    const exploring = seen.length >= 18;
    const out: Choice<Step>[] = [];
    function add(kind: Action["kind"], index = 0, text = `Tép ${w.step}`, weight = 1) {
      if (!exploring && seen.includes(kind) && kind !== "reload") return;
      out.push(choice({ canvas: { kind, index, text } }, weight));
    }
    if (w.state.action?.kind === "edit") {
      add("type", w.state.action.index, w.state.action.text);
    } else if (w.state.action?.kind === "twoTabs") {
      add("writeBoth", 0, w.state.action.text);
    } else if (w.state.action?.kind === "delete") {
      add("confirm", w.state.action.index);
    } else if (!exploring && w.state.action?.kind === "confirm") {
      add("restore");
    } else if (w.state.draft) {
      if (exploring || !seen.includes("redo"))
        add(w.state.draft.undone ? "redo" : "undo", 0, "", 3);
      if (exploring || seen.includes("redo")) add("save");
    } else {
      add("paste");
      if (exploring || !seen.includes("reload") || seen.length === 17) add("reload");
      else if (seen.length === 1) add("drop", 0, `Hồ ${w.step}`);
      if (w.state.action?.kind === "confirm") add("restore", 0, "", 5);
      if (s.notes.length) {
        add("drop", 0, `Hồ ${w.step}`, 2);
        add("theme", 0, s.theme === "night-pond" ? "squishy-toy-box" : "night-pond", 2);
        add("motion", 0, s.reduced ? "off" : "on", 2);
        if (s.notes.length > 1) add("twoTabs", 0, `Đôi ${w.step}`, 3);
        for (const index of new Set([0, s.notes.length - 1])) {
          add("drag", index);
          add("resize", index);
          add("delete", index);
          add("edit", index, ` Sửa ${w.step}`, 2);
        }
      }
    }
    return out;
  },
  act(w, { canvas: a }) {
    const state = w.state;
    state.seen.push(a.kind);
    w.emit("action", a.kind);
    state.action = a;
    state.before = w.snapshots.canvas;
    if (a.kind === "delete") state.deleted = state.before.notes;
    else if (a.kind !== "confirm" && a.kind !== "restore") delete state.deleted;
    if (a.kind === "undo" || a.kind === "redo") state.draft!.undone = a.kind === "undo";
    if (a.kind === "save") delete state.draft;
    w.hosts.canvas.send(a);
  },
  reply(w, _sent, reply) {
    const a = w.state.action!;
    if (a.kind === "type") {
      // SAFETY: only the type action returns the pre- and post-edit HTML.
      const { original, changed } = reply as { original: string; changed: string };
      expect(original, "opened saved paragraph").toEqual(
        w.state.before!.notes[a.index].description,
      );
      expect(changed, "inserted once").toEqual(original.replace("<p>", `<p>${a.text}`));
      w.state.draft = { original, changed, index: a.index, undone: false };
    }
  },
  check(w) {
    const { notes, visible, theme, reduced, editor } = w.snapshots.canvas;
    const { action: a, before, draft, deleted } = w.state;
    if (w.state.seen.length === 18)
      assert(new Set(w.state.seen).size === 17 && a?.kind === "reload", "complete action coverage");
    expect(new Set(notes.map((n) => n._id)).size, "unique cards").toEqual(notes.length);
    expect(visible, "view matches storage").toEqual(
      notes.map(({ _id: id, title, x, y, width, height }) => ({ id, title, x, y, width, height })),
    );
    if (!a || !before) return;
    const prior = before.notes;
    expect(theme, "board theme").toEqual(a.kind === "theme" ? a.text : before.theme);
    expect(reduced, "motion choice").toEqual(
      a.kind === "motion" ? a.text === "on" : before.reduced,
    );
    if (a.kind === "restore") {
      expect(notes, "delete undo exact").toEqual([...deleted]);
      return;
    }
    if (a.kind === "paste" || a.kind === "drop") {
      expect(notes.slice(0, -1), "no replaced cards").toEqual([...prior]);
      expect(notes.at(-1)?.title, "inserted once").toEqual(a.text);
      expect(notes.at(-1)?.description, "pasted paragraph").toEqual(`<p>${a.text}</p>`);
      return;
    }
    if (a.kind === "confirm" || a.kind === "delete") {
      expect(notes, "only target deleted").toEqual(deleted.filter((_, i) => i !== a.index));
      return;
    }
    if (draft)
      expect(editor, "editor history").toEqual(draft.undone ? draft.original : draft.changed);
    const expected = prior.map((n, i) => {
      if (a.kind === "writeBoth" && i < 2) return { ...n, title: `${a.text} ${i}` };
      if (i !== (draft?.index ?? a.index)) return n;
      if (a.kind === "drag")
        return {
          ...n,
          x: n.x + 24,
          y: n.y + 16,
          zIndex: i === prior.length - 1 ? n.zIndex : before.maxZ + 1,
        };
      if (a.kind === "resize") return { ...n, width: n.width + 24, height: n.height + 16 };
      if (draft) return { ...n, description: editor };
      return n;
    });
    expect(notes, "only requested changes").toEqual(expected.sort((a, b) => a.zIndex - b.zIndex));
  },
});
