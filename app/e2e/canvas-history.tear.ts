import type { Page } from "@playwright/test";
import { choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";
import { committed, open, type App } from "./tear-app";

// Undo and redo against a plain list of past boards. Every step uses the real
// mouse and keyboard. After each one, the board, the storage and the list agree.

type Kind =
  | "paste"
  | "note"
  | "selectAll"
  | "clear"
  | "pick"
  | "drag"
  | "copyDrag"
  | "resize"
  | "duplicate"
  | "nudge"
  | "delete"
  | "zoom"
  | "undo"
  | "redo";
type Action = { kind: Kind; index: number; text: string };
type Card = { id: string; title: string; x: number; y: number; width: number; height: number };
type Boards = readonly (readonly Readonly<Card>[])[];
type State = { past: Boards; at: number; action?: Action };
const directions = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];

async function observe({ page }: App) {
  const visible = await page.locator("[data-note-id]").evaluateAll((cards) =>
    cards
      .map((el) => {
        const style = el instanceof HTMLElement ? el.style : null;
        const matrix = new DOMMatrix(style?.transform);
        return {
          id: el.getAttribute("data-note-id") ?? "",
          title: el.querySelector("h3")?.textContent ?? "",
          x: matrix.m41,
          y: matrix.m42,
          width: parseFloat(style?.width ?? ""),
          height: parseFloat(style?.height ?? ""),
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id)),
  );
  const stored = (await committed(page))
    .filter((note) => !note.trashed)
    .map(({ _id: id, title, x, y, width, height }) => ({ id, title, x, y, width, height }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const selected = await page.locator(".canvas-card-shell.is-selected").count();
  return { visible, stored, selected };
}
type Snapshot = Awaited<ReturnType<typeof observe>>;

/** CSS transforms keep fewer digits than storage, so positions differ by about 0.0003 px. */
function agree(visible: Boards[number], stored: Boards[number]) {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
  return (
    visible.length === stored.length &&
    visible.every((card, i) => {
      const saved = stored[i]!;
      return (
        card.id === saved.id &&
        card.title === saved.title &&
        near(card.x, saved.x) &&
        near(card.y, saved.y) &&
        near(card.width, saved.width) &&
        near(card.height, saved.height)
      );
    })
  );
}

/** Waits until two reads in a row match: writes and exit motion have ended. */
async function settle(app: App) {
  let last = "";
  for (let i = 0; i < 40; i++) {
    const next = JSON.stringify(await observe(app));
    const { visible, stored }: Snapshot = JSON.parse(next);
    if (next === last && agree(visible, stored)) return;
    last = next;
    await app.page.waitForTimeout(60);
  }
}

/** A point on the card that the mouse can really press, or null when it is covered. */
function pressPoint(page: Page, index: number) {
  return page.locator("[data-note-id]").evaluateAll((cards, at) => {
    const card = cards[at % cards.length];
    const box = card?.getBoundingClientRect();
    if (!card || !box) return null;
    for (const fy of [0.5, 0.25, 0.75])
      for (const fx of [0.5, 0.25, 0.75]) {
        const point = { x: box.left + box.width * fx, y: box.top + box.height * fy };
        if (card.contains(document.elementFromPoint(point.x, point.y))) return point;
      }
    return null;
  }, index);
}
async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx / 2, from.y + dy / 2, { steps: 2 });
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 2 });
  await page.mouse.up();
}

async function perform(page: Page, { kind, index, text }: Action) {
  const press = (key: string) => page.keyboard.press(key);
  switch (kind) {
    case "paste":
      await page.evaluate((value) => {
        const data = new DataTransfer();
        data.setData("text/plain", value);
        window.dispatchEvent(
          new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
        );
      }, text);
      await page.getByText(text, { exact: true }).first().waitFor();
      break;
    case "note":
      await page.getByRole("region", { name: "Cards canvas" }).focus();
      await press("n");
      await page.locator(".tiptap").waitFor();
      await page.getByLabel("Note title").fill(text);
      await press("Escape");
      await page.locator(".tiptap").waitFor({ state: "detached" });
      break;
    case "selectAll":
      await press("ControlOrMeta+a");
      break;
    case "clear":
      await press("Escape");
      break;
    case "pick": {
      const point = await pressPoint(page, index);
      if (point) await page.mouse.click(point.x, point.y);
      break;
    }
    case "drag":
    case "copyDrag": {
      const point = await pressPoint(page, index);
      if (!point) break;
      if (kind === "copyDrag") await page.keyboard.down("Alt");
      await drag(page, point, index % 2 ? 60 : -50, index % 3 ? 40 : -30);
      if (kind === "copyDrag") await page.keyboard.up("Alt");
      break;
    }
    case "resize": {
      const handles = page.locator(".card-edge, .card-resize-handle");
      const boxes = await handles.evaluateAll((all) =>
        all.flatMap((el) => {
          const box = el.getBoundingClientRect();
          const point = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
          return document.elementFromPoint(point.x, point.y) === el ? [point] : [];
        }),
      );
      const point = boxes[index % Math.max(1, boxes.length)];
      if (point) await drag(page, point, index % 2 ? 34 : -28, index % 3 ? 26 : -22);
      break;
    }
    case "duplicate":
      await press("ControlOrMeta+d");
      break;
    case "nudge":
      await press(["Shift+ArrowRight", "ArrowDown", "Shift+ArrowUp", "ArrowLeft"][index % 4]!);
      break;
    case "delete": {
      // Cards leave after a short animation.
      const picked = await page.locator(".canvas-card-shell.is-selected").count();
      const all = await page.locator("[data-note-id]").count();
      await press("Delete");
      await page.waitForFunction(
        (left) => document.querySelectorAll("[data-note-id]").length === left,
        all - picked,
      );
      break;
    }
    case "zoom":
      await press(index % 2 ? "-" : "+");
      break;
    case "undo":
      await press("ControlOrMeta+z");
      break;
    case "redo":
      await press("ControlOrMeta+Shift+z");
  }
}

const board = host<App, Action, void, Snapshot>({
  open,
  observe,
  act: async (app, action) => {
    await perform(app.page, action);
    await settle(app);
  },
  close: (app) => app.close(),
});

const quiet = new Set<Kind>(["selectAll", "clear", "pick", "zoom"]);
const same = (a: Boards[number], b: Boards[number]) => JSON.stringify(a) === JSON.stringify(b);

/** The list of boards after the last action, given what the board shows now. */
function fold(
  state: Readonly<Omit<State, "past">> & { readonly past: Boards },
  visible: Boards[number],
) {
  const { past, at, action } = state;
  if (action?.kind === "undo") return { past, at: at - 1 };
  if (action?.kind === "redo") return { past, at: at + 1 };
  if (!action || quiet.has(action.kind) || same(visible, past[at]!)) return { past, at };
  return { past: [...past.slice(0, at + 1), visible], at: at + 1 };
}

export default test<{ board: Action }, State, { board: typeof board }>({
  id: "canvas-history",
  hosts: { board },
  maxSteps: 24,
  state: () => ({ past: [[]], at: 0 }),
  choices(w) {
    const { visible, selected } = w.snapshots.board;
    const { action } = w.state;
    const { at, past } = fold(w.state, visible);
    const out: Choice<{ board: Action }>[] = [];
    const add = (kind: Kind, weight = 1, indexes = [w.step]) => {
      for (const index of indexes)
        out.push(choice({ board: { kind, index, text: `Tép ${w.step}` } }, weight));
    };
    if (visible.length < 8) {
      add("paste", 2);
      add("note");
    }
    if (visible.length) {
      const some = [0, visible.length - 1];
      add("pick", 2, some);
      add("drag", 2, some);
      add("zoom");
      add("selectAll");
      if (visible.length < 8) add("copyDrag", 1, some);
    }
    if (selected) {
      add("clear");
      add("resize", 2, directions.map((_, index) => index).slice(0, 3));
      if (visible.length < 8) add("duplicate", 2);
      // Two quick nudges merge into one undo step, so keep them apart here.
      if (action?.kind !== "nudge") add("nudge", 2, [0, 1]);
      add("delete", 2);
    }
    if (at > 0) add("undo", 4);
    if (at < past.length - 1) add("redo", 4);
    return out;
  },
  act(w, { board: action }) {
    Object.assign(w.state, fold(w.state, w.snapshots.board.visible), { action });
    w.emit("action", action.kind);
    w.hosts.board.send(action);
  },
  check(w) {
    const { visible, stored } = w.snapshots.board;
    const { action } = w.state;
    const { past, at } = fold(w.state, visible);
    expect([...visible], `board after ${action?.kind}`).toEqual([...past[at]!]);
    expect(agree(visible, stored), `storage after ${action?.kind}`).toEqual(true);
  },
});
