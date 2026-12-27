import { expect, spyOn, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import {
  cardPreviewTextFor,
  checklistItemsFromHtml,
  notePreviewHtml,
} from "../components/notes/note-preview";
import { notePreviewText } from "../lib/utils";

for (const preview of [notePreviewText, notePreviewHtml]) {
  test(`${preview.name} does not keep a global history of large revisions`, () => {
    const body = "revision ".repeat(8192);
    const original = `<p>${body}0</p>`;
    preview("Draft", original);
    for (let i = 1; i <= 8; i++) preview("Draft", `<p>${body}${i}</p>`);

    // A fresh render of an old revision must derive it again.
    const parse = spyOn(DOMParser.prototype, "parseFromString");
    try {
      expect(preview("Draft", original)).toContain("revision 0");
      expect(parse).toHaveBeenCalled();
    } finally {
      parse.mockRestore();
    }
  });
}

propTest(
  "a title and body containing a null separator cannot reuse another preview",
  { seed: 4215, maxRuns: 24 },
  property(gen.int({ min: 0, max: 99 }), (n) => {
    const first = `<p>first ${n}</p>`;
    const last = `<p>last ${n}</p>`;
    notePreviewHtml("Title", `${first}\0${last}`);
    expect(notePreviewHtml(`Title\0${first}`, last), "current body only").toBe(last);
    // PBT_REPLAY=tpbt1_VFBCVAEATft5rXX-3TEBAGQAAQAAAVZfo4o
  }).example([0]),
);

test("cardPreviewTextFor keeps the first code line, even when it matches the title", () => {
  const code = "<pre><code>title line\nbody</code></pre>";
  expect(cardPreviewTextFor("code", "dropped", code)).toBe("title line\nbody");
  expect(cardPreviewTextFor("short", "body only", "<p>title line</p><p>body only</p>")).toBe(
    "body only",
  );
});

test("checklistItemsFromHtml inlines plain nested lists and keeps nested task items separate", () => {
  const html =
    '<ul data-type="taskList">' +
    '<li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Parent</p><ul><li>detail</li></ul></div></li>' +
    '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Two</p><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Nested</p></li></ul></div></li>' +
    "</ul>";
  expect(checklistItemsFromHtml(html)).toEqual([
    { checked: true, label: "Parent detail" },
    { checked: false, label: "Two" },
    { checked: true, label: "Nested" },
  ]);
  expect(checklistItemsFromHtml("<ul><li>plain</li></ul>")).toBeNull();
});
