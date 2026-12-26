import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { Window } from "happy-dom";
import { CARD_KINDS } from "../lib/ingest";
import { copyCardsToClipboard, markdownForCards, payloadsForCards } from "../lib/card-export";
import { putGuestBlob } from "../lib/guest-blobs";

let previous: PropertyDescriptor | undefined;
let window: Window;
beforeEach(() => {
  previous = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  window = new Window();
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: window.navigator.clipboard,
  });
});
afterEach(async () => {
  if (previous) Object.defineProperty(navigator, "clipboard", previous);
  else Reflect.deleteProperty(navigator, "clipboard");
  await window.happyDOM.close();
});

propTest(
  "multi-card copy writes Markdown in board order without opening media storage",
  { seed: 4208, maxRuns: 64 },
  property(
    gen.array(gen.constantFrom(...CARD_KINDS), { minLength: 2, maxLength: 50 }),
    async (kinds) => {
      const cards = kinds.map((kind, i) => ({ _id: String(i), title: `Card ${i}`, kind }));
      const open = spyOn(indexedDB, "open");
      try {
        expect(await copyCardsToClipboard(await payloadsForCards(cards)), "copy succeeded").toBe(
          true,
        );
        expect(await navigator.clipboard.readText(), "ordered Markdown").toBe(
          markdownForCards(cards),
        );
        expect(open, "no original lookups").not.toHaveBeenCalled();
      } finally {
        open.mockRestore();
      }
    },
  ).example([["note", "note"]]),
);

test("a single SVG copies its original content", async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><title>Original</title></svg>';
  await putGuestBlob("logo", new Blob([svg], { type: "image/svg+xml" }));
  const cards = [{ _id: "logo", title: "Logo", kind: "image" as const }];
  expect(await copyCardsToClipboard(await payloadsForCards(cards))).toBe(true);
  expect(await navigator.clipboard.readText()).toBe(svg);
});

test("empty selections and refused writes report failure", async () => {
  expect(await copyCardsToClipboard([])).toBe(false);
  const permission = await window.navigator.permissions.query({ name: "clipboard-write" });
  permission.state = "denied";
  const cards = [
    { _id: "a", title: "A" },
    { _id: "b", title: "B" },
  ];
  expect(await copyCardsToClipboard(await payloadsForCards(cards))).toBe(false);
});
