import { expect, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { buildBoardPack, parseBoardPack } from "../lib/board-pack";
import { resolveTheme, themes } from "../themes";
import { readChoice, saveChoice } from "../themes/preferences";

test("system and unknown ids follow the OS; explicit themes stay pinned", () => {
  expect(resolveTheme(undefined, false).id).toBe("squishy-toy-box");
  expect(resolveTheme("missing", true).id).toBe("night-pond");
  expect(resolveTheme("constructor", false).id).toBe("squishy-toy-box");
  expect(resolveTheme("squishy-toy-box", true).mode).toBe("light");
  expect(resolveTheme("night-pond", false).mode).toBe("dark");
  expect(new Set(themes.map((theme) => theme.id)).size).toBe(themes.length);
});

test("choices are independent per board and resetting one keeps the other", () => {
  const a = crypto.randomUUID(),
    b = crypto.randomUUID();
  try {
    saveChoice(a, "night-pond");
    saveChoice(b, "squishy-toy-box");
    expect(readChoice(a)).toBe("night-pond");
    saveChoice(a, undefined);
    expect(readChoice(a)).toBeUndefined();
    expect(readChoice(b)).toBe("squishy-toy-box");
  } finally {
    saveChoice(a, undefined);
    saveChoice(b, undefined);
  }
});

test("v1 packs round-trip absent, explicit and future theme ids without changing cards", async () => {
  const notes = [
    {
      _id: "a",
      _creationTime: 12,
      userId: "guest",
      boardId: "guest-board",
      title: "Đừng quên",
      description: "<p>  Á &amp; ớ  </p>",
      color: "pink",
      x: -10.25,
      y: 875,
      width: 201,
      height: 289,
      zIndex: 7,
      trashed: false,
    },
  ];
  const input = { name: "Test", viewport: { zoom: 0.8, panX: 2, panY: 3 }, groups: [], notes };
  const original = await buildBoardPack(input);
  for (const themeId of [undefined, "night-pond", "future"]) {
    const pack = parseBoardPack(JSON.stringify(await buildBoardPack({ ...input, themeId })));
    expect(pack.version).toBe(1);
    expect(pack.board).toEqual(themeId ? { name: "Test", themeId } : { name: "Test" });
    expect(pack.notes).toEqual(original.notes);
    expect(pack.viewport).toEqual(input.viewport);
  }
  expect(() =>
    parseBoardPack(JSON.stringify({ ...original, board: { name: "a", themeId: {} } })),
  ).toThrow();
});

function luminance(hex: string) {
  expect(hex).toMatch(/^#[a-f0-9]{6}$/i);
  const [r, g, b] = [1, 3, 5].map((start) => {
    const c = parseInt(hex.slice(start, start + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const { id, tokens: t } of themes) {
  const pairs = [
    [t.actionInk, t.action],
    [t.errorInk, t.error],
  ];
  for (const surface of [t.canvas, t.panel, t.muted, ...Object.values(t.notes)]) {
    for (const text of [t.ink, t.secondary]) pairs.push([text, surface]);
  }
  const contrast = property(gen.int({ min: 0, max: pairs.length - 1 }), (index) => {
    const [ink, surface] = pairs[index];
    const [a, b] = [luminance(ink), luminance(surface)].sort((x, y) => x - y);
    expect((b + 0.05) / (a + 0.05), `${id}: ${ink} on ${surface}`).toBeGreaterThanOrEqual(4.5);
  });
  // Enumerate every pair even when the random budget is small.
  propTest(
    `${id} text and surfaces meet WCAG AA`,
    { seed: 20261213, maxRuns: 24 },
    pairs.reduce((prop, _, i) => prop.example([i]), contrast),
  );
}
