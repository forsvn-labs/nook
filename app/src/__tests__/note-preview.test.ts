import { expect, spyOn, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { notePreviewHtml } from "../components/notes/note-preview";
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

test("a rich preview parses once and drops unsafe markup", () => {
  const parse = spyOn(DOMParser.prototype, "parseFromString");
  try {
    expect(
      notePreviewHtml(
        "Title",
        '<p onclick="bad()"><strong>Keep</strong><script>bad()</script></p>',
      ),
    ).toBe("<p><strong>Keep</strong></p>");
    expect(parse).toHaveBeenCalledTimes(1);
  } finally {
    parse.mockRestore();
  }
});
