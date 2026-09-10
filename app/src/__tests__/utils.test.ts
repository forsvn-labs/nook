import { test, expect, describe } from "bun:test";
import { cn } from "../lib/utils";

// cn()
test("cn merges class names", () => {
  expect(cn("foo", "bar")).toBe("foo bar");
});

test("cn handles conditional classes", () => {
  const hidden: string | false = false;
  expect(cn("base", hidden && "hidden", "extra")).toBe("base extra");
});

test("cn merges tailwind conflicts", () => {
  expect(cn("px-4", "px-2")).toBe("px-2");
});

// stripHtml needs DOMParser; htmlToMarkdown also needs HTMLElement (browser globals).
const hasDomParser = typeof globalThis.DOMParser !== "undefined";
const hasHtmlElement = typeof globalThis.HTMLElement !== "undefined";

describe.skipIf(!hasDomParser)("stripHtml", () => {
  test("removes tags and returns text", async () => {
    const { stripHtml } = await import("../lib/utils");
    expect(stripHtml("<p>Hello <strong>world</strong></p>")).toBe("Hello world");
  });

  test("returns empty string for empty input", async () => {
    const { stripHtml } = await import("../lib/utils");
    expect(stripHtml("")).toBe("");
  });
});

describe.skipIf(!hasHtmlElement)("htmlToMarkdown", () => {
  test("converts bold", async () => {
    const { htmlToMarkdown } = await import("../lib/utils");
    expect(htmlToMarkdown("<strong>bold</strong>")).toBe("**bold**");
  });

  test("converts italic", async () => {
    const { htmlToMarkdown } = await import("../lib/utils");
    expect(htmlToMarkdown("<em>italic</em>")).toBe("*italic*");
  });

  test("converts links", async () => {
    const { htmlToMarkdown } = await import("../lib/utils");
    expect(htmlToMarkdown('<a href="https://example.com">link</a>')).toBe("[link](https://example.com)");
  });

  test("converts headings", async () => {
    const { htmlToMarkdown } = await import("../lib/utils");
    expect(htmlToMarkdown("<h1>Title</h1>")).toBe("# Title");
  });

  test("converts unordered list", async () => {
    const { htmlToMarkdown } = await import("../lib/utils");
    const result = htmlToMarkdown("<ul><li>one</li><li>two</li></ul>");
    expect(result).toContain("- one");
    expect(result).toContain("- two");
  });
});
