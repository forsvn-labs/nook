import { describe, expect, test } from "bun:test";
import { createHistory, HISTORY_LIMIT } from "../lib/canvas-history";

function counter() {
  const state = { value: 0 };
  const step = (by: number) => ({
    label: `add ${by}`,
    undo: async () => void (state.value -= by),
    redo: async () => void (state.value += by),
  });
  return { state, step };
}

describe("canvas history", () => {
  test("undo and redo walk the same steps; a new step clears redo", async () => {
    const history = createHistory();
    const { state, step } = counter();
    for (const by of [1, 10]) {
      state.value += by;
      history.push(step(by));
    }
    expect(await history.undo()).toBe("add 10");
    expect(state.value).toBe(1);
    expect(await history.redo()).toBe("add 10");
    expect(state.value).toBe(11);
    await history.undo();
    state.value += 100;
    history.push(step(100));
    expect(await history.redo()).toBeNull();
    expect(state.value).toBe(101);
  });

  test("empty stacks do nothing", async () => {
    const history = createHistory();
    expect(await history.undo()).toBeNull();
    expect(await history.redo()).toBeNull();
  });

  test("fast repeated undo runs one step at a time, in order", async () => {
    const history = createHistory();
    const order: string[] = [];
    for (const name of ["a", "b", "c"]) {
      history.push({
        label: name,
        undo: async () => {
          order.push(`${name} start`);
          await new Promise((resolve) => setTimeout(resolve, name === "c" ? 5 : 0));
          order.push(`${name} end`);
        },
        redo: async () => {},
      });
    }
    await Promise.all([history.undo(), history.undo(), history.undo()]);
    expect(order).toEqual(["c start", "c end", "b start", "b end", "a start", "a end"]);
  });

  test("a toast undo and the keyboard cannot undo one delete twice", async () => {
    const history = createHistory();
    const { state, step } = counter();
    const entry = step(5);
    state.value = 5;
    history.push(entry);
    await Promise.all([history.undoEntry(entry), history.undoEntry(entry), history.undo()]);
    expect(state.value).toBe(0);
    await history.redo();
    expect(state.value).toBe(5);
  });

  test("a failed step stays available to retry", async () => {
    const history = createHistory();
    let fail = true;
    let undone = 0;
    history.push({
      label: "flaky",
      undo: async () => {
        if (fail) throw new Error("storage full");
        undone += 1;
      },
      redo: async () => {},
    });
    await expect(history.undo()).rejects.toThrow("storage full");
    fail = false;
    expect(await history.undo()).toBe("flaky");
    expect(undone).toBe(1);
  });

  test("quick nudges with one key merge into one step", async () => {
    const history = createHistory();
    const { state, step } = counter();
    let time = 0;
    for (const at of [0, 100, 200, 5000]) {
      time = at;
      state.value += 8;
      history.push(step(8), { mergeKey: "nudge:a", now: time });
    }
    await history.undo();
    expect(state.value).toBe(24);
    await history.undo();
    expect(state.value).toBe(0);
    await history.redo();
    expect(state.value).toBe(24);
  });

  test("keeps a bounded number of steps, and clear drops them", async () => {
    const history = createHistory();
    const { state, step } = counter();
    for (let i = 0; i < HISTORY_LIMIT + 5; i += 1) history.push(step(1));
    let count = 0;
    while (await history.undo()) count += 1;
    expect(count).toBe(HISTORY_LIMIT);
    history.push(step(1));
    history.clear();
    const before = state.value;
    expect(await history.undo()).toBeNull();
    expect(state.value).toBe(before);
  });
});
