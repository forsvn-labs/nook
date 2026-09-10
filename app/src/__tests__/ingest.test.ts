import { test, expect, describe } from "bun:test";
import {
  blobFromDataUrl,
  draftFromPasteItem,
  extForMime,
  formatBytes,
  guessText,
  isDirectFileUrl,
  itemFromFile,
  itemFromPlainAndHtml,
  itemsFromClipboardParts,
  itemsFromDataTransfer,
  kindFromGuess,
  kindFromMime,
  labelForMime,
  mimeForName,
  nameForPastedFile,
  nameFromUrl,
  sanitizeHtml,
  textVariants,
  timestampName,
  urlsFromUriList,
} from "../lib/ingest";

describe("guessText", () => {
  test("pretty-prints valid JSON", () => {
    const guess = guessText('{"a":1}');
    expect(guess.kind).toBe("json");
    expect(guess.mime).toBe("application/json");
    expect(guess.formatted).toBe('{\n  "a": 1\n}');
  });

  test("treats a lone URL as a link", () => {
    const guess = guessText("https://example.com/path");
    expect(guess.kind).toBe("url");
    expect(guess.label).toBe("Link");
  });

  test("detects SVG markup", () => {
    expect(guessText("<svg xmlns='http://www.w3.org/2000/svg'></svg>").kind).toBe("svg");
  });

  test("detects markdown", () => {
    expect(guessText("# Hello\n\nA paragraph").kind).toBe("markdown");
  });

  test("detects tab-separated tables as TSV", () => {
    const guess = guessText("a\tb\n1\t2");
    expect(guess.kind).toBe("csv");
    expect(guess.ext).toBe("tsv");
  });

  test("detects comma tables as CSV", () => {
    const guess = guessText("a,b\n1,2");
    expect(guess.kind).toBe("csv");
    expect(guess.ext).toBe("csv");
  });

  test("detects YAML as data", () => {
    const guess = guessText("name: nook\nkind: canvas");
    expect(guess.kind).toBe("yaml");
    expect(kindFromGuess(guess)).toBe("data");
  });
});

describe("blobFromDataUrl", () => {
  test("decodes a base64 PNG data URL into the real blob", async () => {
    const png =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const decoded = blobFromDataUrl(png);
    expect(decoded).not.toBeNull();
    expect(decoded?.mime).toBe("image/png");
    expect(decoded?.blob.size).toBeGreaterThan(0);
    const bytes = new Uint8Array(await decoded!.blob.arrayBuffer());
    expect(bytes[0]).toBe(0x89);
    expect(bytes[1]).toBe(0x50);
  });

  test("decodes a URL-encoded text data URL", async () => {
    const decoded = blobFromDataUrl("data:text/plain,hello%20world");
    expect(decoded?.mime).toBe("text/plain");
    expect(await decoded?.blob.text()).toBe("hello world");
    expect(decoded?.text).toBe("hello world");
  });

  test("returns null for ordinary text", () => {
    expect(blobFromDataUrl("hello")).toBeNull();
  });
});

describe("mime helpers", () => {
  test("mimeForName maps Superpaste extensions", () => {
    expect(mimeForName("shot.png")).toBe("image/png");
    expect(mimeForName("deck.pptx")).toContain("presentationml");
    expect(mimeForName("notes.md")).toBe("text/markdown");
    expect(mimeForName("unknown.bin", "application/octet-stream")).toBe("application/octet-stream");
  });

  test("extForMime prefers the first Superpaste mapping", () => {
    expect(extForMime("image/jpeg")).toBe("jpg");
    expect(extForMime("application/json")).toBe("json");
    expect(extForMime("image/svg+xml")).toBe("svg");
  });

  test("labelForMime matches Superpaste wording", () => {
    expect(labelForMime("image/svg+xml")).toBe("SVG image");
    expect(labelForMime("application/pdf")).toBe("PDF");
    expect(labelForMime("image/png")).toBe("PNG image");
    expect(labelForMime("video/mp4")).toBe("MP4 video");
  });
});

describe("names", () => {
  test("timestampName uses Superpaste's date-time shape", () => {
    const now = new Date("2026-09-09T10:05:06");
    expect(timestampName("paste", "txt", now)).toBe("paste-20260909-100506.txt");
  });

  test("nameFromUrl uses the path filename when it has an extension", () => {
    expect(nameFromUrl("https://cdn.example.com/photos/cat.png?w=2")).toBe("cat.png");
  });

  test("nameFromUrl falls back to host plus last path segment", () => {
    expect(nameFromUrl("https://www.example.com/album/summer")).toBe("example-com-summer");
  });

  test("nameForPastedFile timestamps screenshot-like image names", () => {
    const now = new Date("2026-09-09T10:05:06");
    expect(nameForPastedFile("image.png", "image/png", now)).toBe("clipboard-20260909-100506.png");
    expect(nameForPastedFile("report.pdf", "application/pdf", now)).toBe("report.pdf");
  });

  test("formatBytes uses SI thousands", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(12_000)).toBe("12.0 KB");
    expect(formatBytes(2_500_000)).toBe("2.5 MB");
  });
});

describe("HTML plus plain variants", () => {
  test("defaults to plain text and offers rich HTML as a second representation", () => {
    const variants = textVariants("hello", "<p>hello</p>");
    expect(variants[0]?.key).toBe("primary");
    expect(variants[0]?.mime).toBe("text/plain");
    expect(variants.some((variant) => variant.key === "html" && variant.mime === "text/html")).toBe(true);
  });

  test("does not silently prefer webpage HTML over the plain words", () => {
    const item = itemFromPlainAndHtml("Room to think", "<div class='messy'><span>Room to think</span></div>");
    expect(item?.mime).toBe("text/plain");
    expect(item?.text).toBe("Room to think");
  });

  test("HTML tables offer a CSV variant", () => {
    const variants = textVariants("cells", "<table><tr><td>a</td><td>b</td></tr></table>");
    expect(variants.some((variant) => variant.key === "csv" && variant.text.includes("a"))).toBe(true);
  });

  test("HTML-only paste derives the note text from the markup", () => {
    const item = itemFromPlainAndHtml("", "<p>only the rich words</p>");
    expect(item?.text).toBe("only the rich words");
    expect(item?.variants.some((variant) => variant.key === "html")).toBe(true);
  });

  test("data URL paste uses decoded bytes as text, not the URL string", () => {
    const item = itemFromPlainAndHtml("data:text/plain,hello%20world", null);
    expect(item?.text).toBe("hello world");
    expect(item?.text).not.toContain("data:");
  });

  test("note drafts keep CSV as a second representation", () => {
    const item = itemFromPlainAndHtml("cells", "<table><tr><td>a</td><td>b</td></tr></table>");
    const result = draftFromPasteItem(item!);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.kind).toBe("note");
      expect(result.draft.textPreview).toContain("a");
      expect(result.draft.htmlAlt).toBeDefined();
    }
  });

  test("pretty JSON gets a formatted variant", () => {
    const variants = textVariants('{"a":1}', null);
    expect(variants.some((variant) => variant.key === "formatted" && variant.text.includes("\n"))).toBe(true);
  });
});

describe("uri-list", () => {
  test("splits multiple URLs into one card apiece", async () => {
    const items = await itemsFromClipboardParts([
      {
        type: "text/uri-list",
        blob: new Blob(["https://a.example/\nhttps://b.example/photo.png\n# comment\n"], { type: "text/uri-list" }),
      },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0]?.href).toBe("https://a.example/");
    expect(items[1]?.href).toBe("https://b.example/photo.png");
  });

  test("prefers uri-list over messy webpage HTML", async () => {
    const items = await itemsFromClipboardParts([
      { type: "text/uri-list", blob: new Blob(["https://nook.example/board\n"], { type: "text/uri-list" }) },
      { type: "text/html", blob: new Blob(["<a href='https://nook.example/board'>messy</a>"], { type: "text/html" }) },
      { type: "text/plain", blob: new Blob(["Click here"], { type: "text/plain" }) },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0]?.href).toBe("https://nook.example/board");
    const result = draftFromPasteItem(items[0]!);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.draft.kind).toBe("link");
  });

  test("urlsFromUriList ignores comments", () => {
    expect(urlsFromUriList("# comment\nhttps://example.com/file.pdf")).toEqual(["https://example.com/file.pdf"]);
  });
});

describe("URL vs media", () => {
  test("a page URL is a link, not a file", () => {
    const item = itemFromPlainAndHtml("https://superpaste.app/", null);
    expect(item?.href).toBe("https://superpaste.app/");
    const result = draftFromPasteItem(item!);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.draft.kind).toBe("link");
    expect(isDirectFileUrl("https://superpaste.app/")).toBe(false);
  });

  test("a URL that points at a file is still a link with fetch offered", () => {
    const item = itemFromPlainAndHtml("https://cdn.example.com/clip.mp4", null);
    const result = draftFromPasteItem(item!);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.kind).toBe("link");
      expect(result.draft.fetchable).toBe(true);
    }
    expect(isDirectFileUrl("https://cdn.example.com/clip.mp4")).toBe(true);
  });

  test("kindFromMime maps Superpaste families", () => {
    expect(kindFromMime("image/webp")).toBe("image");
    expect(kindFromMime("video/quicktime")).toBe("video");
    expect(kindFromMime("audio/mpeg")).toBe("audio");
    expect(kindFromMime("application/pdf")).toBe("document");
    expect(kindFromMime("application/json")).toBe("data");
    expect(kindFromGuess(guessText("const x = 1;"))).toBe("data");
  });
});

describe("clipboard files and unknown types", () => {
  test("an image file becomes an image draft", async () => {
    const file = new File([new Uint8Array([1, 2, 3, 4])], "shot.png", { type: "image/png" });
    const item = await itemFromFile(file);
    const result = draftFromPasteItem(item);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.kind).toBe("image");
      expect(result.draft.blob).toBeDefined();
    }
  });

  test("unknown bytes are still accepted as a document card", async () => {
    const file = new File([new Uint8Array([0, 1, 2])], "mystery.bin", { type: "application/octet-stream" });
    const item = await itemFromFile(file);
    const result = draftFromPasteItem(item);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.draft.kind).toBe("document");
  });

  test("a text/csv clipboard type still becomes a data card", async () => {
    const items = await itemsFromClipboardParts([
      { type: "text/csv", blob: new Blob(["a,b\n1,2"], { type: "text/csv" }) },
    ]);
    expect(items).toHaveLength(1);
    const result = draftFromPasteItem(items[0]!);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.draft.kind).toBe("data");
  });

  test("a text/csv-only drop still becomes a data card", async () => {
    const items = await itemsFromDataTransfer(
      {
        files: [],
        items: [],
        types: ["text/csv"],
        getData: (type: string) => (type === "text/csv" ? "a,b\n1,2" : ""),
      },
      "drop",
    );
    expect(items).toHaveLength(1);
    const result = draftFromPasteItem(items[0]!);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.draft.kind).toBe("data");
  });

  test("oversized text/plain becomes a stored document, not an empty note", async () => {
    const huge = new File([new Uint8Array(2_000_001).fill(65)], "big.txt", { type: "text/plain" });
    const item = await itemFromFile(huge);
    expect(item.text).toBeNull();
    const result = draftFromPasteItem(item);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.kind).toBe("document");
      expect(result.draft.blob).toBeDefined();
    }
  });

  test("file payloads win over text parts", async () => {
    const items = await itemsFromClipboardParts([
      { type: "image/png", blob: new Blob([new Uint8Array([9, 8, 7])], { type: "image/png" }) },
      { type: "text/plain", blob: new Blob(["ignored"], { type: "text/plain" }) },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0]?.mime).toBe("image/png");
  });

  test("refuses a blob over the honest size cap", async () => {
    const huge = new File([new Uint8Array(13 * 1024 * 1024)], "big.png", { type: "image/png" });
    const item = await itemFromFile(huge);
    const result = draftFromPasteItem(item);
    expect(result.ok).toBe(false);
    if (result.ok === false) expect(result.reason).toContain("12");
  });
});

describe("sanitizeHtml", () => {
  test("strips scripts and javascript URLs", () => {
    const cleaned = sanitizeHtml(
      `<p>ok</p><script>alert(1)</script><a href="javascript:alert(1)">x</a><img src=x onerror=alert(1)>`,
    );
    expect(cleaned.toLowerCase()).not.toContain("<script");
    expect(cleaned.toLowerCase()).not.toContain("javascript:");
    expect(cleaned.toLowerCase()).not.toContain("onerror");
    expect(cleaned).toContain("ok");
  });

  test("keeps Tiptap task list data attributes", () => {
    const cleaned = sanitizeHtml(
      `<ul data-type="taskList"><li data-type="taskItem" data-checked="true">done</li></ul>`,
    );
    expect(cleaned).toContain("data-type");
    expect(cleaned).toContain("data-checked");
    expect(cleaned).toContain("done");
  });
});
