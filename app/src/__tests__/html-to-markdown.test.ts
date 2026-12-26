import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { expect, test } from "bun:test";
import { htmlToMarkdown } from "../lib/utils";

test("ordered lists read the sibling collection at most once per list", () => {
  const prototype = Object.getPrototypeOf(HTMLElement.prototype);
  const children = Object.getOwnPropertyDescriptor(prototype, "children")!;
  let reads = 0;
  Object.defineProperty(prototype, "children", {
    ...children,
    get(this: Element) {
      if (this.tagName === "OL") reads++;
      return children.get!.call(this);
    },
  });
  try {
    const html = `<ol>${"<li>item</li>".repeat(64)}</ol>`;
    expect(htmlToMarkdown(html)).toEndWith("64. item");
    expect(reads).toBeLessThanOrEqual(1);
  } finally {
    Object.defineProperty(prototype, "children", children);
  }
});

propTest(
  "ordered list numbers count element siblings and skip text and comments",
  { seed: 4205, maxRuns: 100 },
  property(gen.int(0, 8), gen.int(0, 8), (before, between) => {
    const gap = "<span></span><!-- gap -->";
    const html = `<ol> ${gap.repeat(before)}<li>one</li>\n${gap.repeat(between)}<li>two</li></ol>`;
    expect(htmlToMarkdown(html), "element positions").toBe(
      `${before + 1}. one\n\n${before + between + 2}. two`,
    );
  }),
);

test("nested and adjacent lists restart numbering and ignore start, reversed and value", () => {
  const html =
    '<ol start="7" reversed><li value="9"><p>outer</p><ol><li>first</li><li>second</li></ol></li>' +
    "<li><p>last</p><ul><li>bullet</li></ul></li></ol><ol><li>new</li></ol>";
  expect(htmlToMarkdown(html)).toBe(
    "1. outer\n\n1. first\n2. second\n2. last\n\n- bullet\n\n1. new",
  );
});

test("non-HTML elements take a position even when their content is skipped", () => {
  expect(htmlToMarkdown("<ol><svg></svg><li><strong>item</strong></li></ol>")).toBe("2. **item**");
});
