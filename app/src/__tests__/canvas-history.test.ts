import { describe, expect, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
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

propTest(
  "one relative write replays all successful nudges on the latest position",
  { seed: 4221, maxRuns: 100 },
  property(
    gen.array(gen.constantFrom([8, 0], [-40, 0], [0, 40], [0, -8]), {
      minLength: 2,
      maxLength: 30,
    }),
    async (steps) => {
      const history = createHistory();
      let x = 0,
        y = 0,
        writes = 0;
      const move = async (_ids: string[], dx: number, dy: number) => {
        writes++;
        x += dx;
        y += dy;
      };
      const pending = steps.map(([dx, dy], i) => history.nudge(["a"], dx, dy, move, i));
      await Promise.all(pending);
      const moved = [x, y];
      x += 13;
      y -= 3;
      await history.undo();
      expect([x, y], "keep other edits").toEqual([13, -3]);
      const count = moved.some(Boolean) ? 1 : 0;
      expect(writes, "one undo").toBe(steps.length + count);
      await history.redo();
      expect([x, y], "apply once").toEqual([moved[0] + 13, moved[1] - 3]);
      expect(writes, "one redo").toBe(steps.length + count * 2);
    },
  ),
);

test("failed nudges do not move cards on replay and failed undo can retry", async () => {
  const history = createHistory();
  let x = 0;
  let fail = false;
  const move = async (_ids: string[], dx: number) => {
    if (fail) throw new Error("full");
    x += dx;
  };
  await history.nudge(["a"], 8, 0, move, 0);
  fail = true;
  await expect(history.nudge(["a"], 40, 0, move, 1)).rejects.toThrow("full");
  await expect(history.undo()).rejects.toThrow("full");
  fail = false;
  await history.undo();
  expect(x).toBe(0);
  fail = true;
  await expect(history.nudge(["a"], 8, 0, move, 2)).rejects.toThrow("full");
  fail = false;
  expect(await history.redo()).toBe("move");
  expect(x).toBe(8);
  await history.undo();
  expect(await history.undo()).toBeNull();
});

test("nudges keep selection, time, and other actions separate", async () => {
  const history = createHistory();
  const log: string[] = [];
  const move = async (ids: string[], dx: number) => void log.push(ids.join("|") + dx);
  await history.nudge(["a,b"], 8, 0, move, 0);
  await history.nudge(["a", "b"], 8, 0, move, 1);
  await history.nudge(["a", "b"], 40, 0, move, 801);
  history.push({ label: "other", undo: async () => void log.push("other"), redo: async () => {} });
  await history.nudge(["a", "b"], 8, 0, move, 802);
  log.length = 0;
  while (await history.undo()) {
    // Drain the history.
  }
  expect(log).toEqual(["a|b-8", "other", "a|b-40", "a|b-8", "a,b-8"]);
});

test("immediate undo waits for pending nudges and ignores a rejected write", async () => {
  const history = createHistory();
  const pending = Promise.withResolvers<void>();
  const moves: number[] = [];
  const move = async (_ids: string[], dx: number) => {
    if (dx === 8) await pending.promise;
    if (dx === 40) throw new Error("full");
    moves.push(dx);
  };
  const first = history.nudge(["a"], 8, 0, move, 0);
  const second = history.nudge(["a"], 40, 0, move, 1);
  const undo = history.undo();
  await expect(second).rejects.toThrow("full");
  pending.resolve();
  await Promise.all([first, undo]);
  expect(moves).toEqual([8, -8]);
  await history.redo();
  expect(moves).toEqual([8, -8, 8]);
});

test("a nudge after immediate undo starts a new step while storage is busy", async () => {
  const history = createHistory();
  const pending = Promise.withResolvers<void>();
  let x = 0;
  const move = async (_ids: string[], dx: number) => {
    await pending.promise;
    x += dx;
  };
  const first = history.nudge(["a"], 8, 0, move, 0);
  const undo = history.undo();
  await Promise.resolve();
  const next = history.nudge(["a"], 40, 0, move, 1);
  pending.resolve();
  await Promise.all([first, undo, next]);
  expect(x).toBe(40);
  expect(await history.redo()).toBeNull();
  await history.undo();
  expect(x).toBe(0);
});

test("new nudges follow an in-flight redo", async () => {
  const history = createHistory();
  const pending = Promise.withResolvers<void>();
  let x = 0;
  let wait = false;
  const move = async (_ids: string[], dx: number) => {
    if (wait && dx === 8) await pending.promise;
    x += dx;
  };
  await history.nudge(["a"], 8, 0, move, 0);
  await history.undo();
  wait = true;
  const redo = history.redo();
  await Promise.resolve();
  const next = history.nudge(["a"], 40, 0, move, 1);
  pending.resolve();
  await Promise.all([redo, next]);
  await history.undo();
  expect(x).toBe(8);
});

test("clearing a board discards history that is still waiting on storage", async () => {
  const history = createHistory();
  const pending = Promise.withResolvers<void>();
  const nudge = history.nudge(["a"], 8, 0, () => pending.promise);
  history.push(counter().step(1));
  history.clear();
  pending.resolve();
  await nudge;
  expect(await history.undo()).toBeNull();
});

test("clearing a board during a nudge replay cannot restore the old step", async () => {
  const history = createHistory();
  const started = Promise.withResolvers<void>();
  const pending = Promise.withResolvers<void>();
  await history.nudge(["a"], 8, 0, async (_ids, dx) => {
    if (dx < 0) {
      started.resolve();
      await pending.promise;
    }
  });
  const undo = history.undo();
  await started.promise;
  history.clear();
  pending.resolve();
  await undo;
  expect(await history.redo()).toBeNull();
});
