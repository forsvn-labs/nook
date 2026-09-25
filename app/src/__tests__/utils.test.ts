import { test, expect, describe } from "bun:test";
import { htmlToMarkdown, stripHtml } from "../lib/utils";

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
    expect(htmlToMarkdown('<a href="https://example.com">link</a>')).toBe("[link](https://example.com)");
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
