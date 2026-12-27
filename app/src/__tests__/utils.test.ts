import { test, expect, describe } from "bun:test";
import { htmlToMarkdown, notePreviewText, stripHtml } from "../lib/utils";

describe("stripHtml", () => {
  test("removes tags and returns text", () => {
    expect(stripHtml("<p>Hello <strong>world</strong></p>")).toBe("Hello world");
  });
});

describe("htmlToMarkdown", () => {
  test("converts bold", () => {
    expect(htmlToMarkdown("<strong>bold</strong>")).toBe("**bold**");
  });

  test("converts italic", () => {
    expect(htmlToMarkdown("<em>italic</em>")).toBe("*italic*");
  });

  test("converts links", () => {
    expect(htmlToMarkdown('<a href="https://example.com">link</a>')).toBe(
      "[link](https://example.com)",
    );
  });

  test("converts headings", () => {
    expect(htmlToMarkdown("<h1>Title</h1>")).toBe("# Title");
  });

  test("converts unordered list", () => {
    const result = htmlToMarkdown("<ul><li>one</li><li>two</li></ul>");
    expect(result).toContain("- one");
    expect(result).toContain("- two");
  });
});

test("note memoization notices link descriptions, favicons, and media aspect changes", async () => {
  const { noteFieldsEqual } = await import("../lib/utils");
  const base = {
    _id: "link",
    title: "A link",
    x: 0,
    y: 0,
    width: 240,
    height: 240,
    zIndex: 1,
    color: "yellow",
    trashed: false,
    unfurlDescription: "Old description",
    unfurlFavicon: "https://example.test/old.ico",
    aspectRatio: 1,
  };
  const changed = [
    { ...base, unfurlDescription: "New description" },
    { ...base, unfurlFavicon: "https://example.test/new.ico" },
    { ...base, aspectRatio: 2 },
  ];
  for (const card of changed) expect(noteFieldsEqual(base, card)).toBe(false);
});

describe("note preview text", () => {
  test("drops a first line that repeats the title", () => {
    expect(
      notePreviewText("Groceries", "<p>Groceries</p><ul><li>oat milk</li><li>basil</li></ul>"),
    ).toBe("oat milk\nbasil");
  });
  test("is empty when the body only repeats the title", () => {
    expect(notePreviewText("Hello", "<p>Hello</p>")).toBe("");
  });
  test("keeps a body that does not start with the title and collapses blank runs", () => {
    expect(notePreviewText("Plan", "<p>first</p><p></p><p></p><p>second</p>")).toBe(
      "first\n\nsecond",
    );
  });
  test("handles a missing body", () => {
    expect(notePreviewText("Plan", undefined)).toBe("");
  });
});

describe("stripHtml table cells", () => {
  test("keeps paragraphs inside one cell on separate lines", () => {
    const html =
      "<table><tbody><tr><th><p>Name</p></th><th><p>Val</p></th></tr>" +
      "<tr><td><p>one</p><p>two</p></td><td><p>ok</p></td></tr></tbody></table>";
    expect(stripHtml(html)).toBe("Name Val\none\ntwo ok");
  });
});
