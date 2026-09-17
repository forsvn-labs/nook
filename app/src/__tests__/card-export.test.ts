import { describe, expect, test } from "bun:test";
import { CARD_KINDS } from "../lib/ingest";
import {
  clipboardPlanForCard,
  downloadBlobForCard,
  downloadPlanForCard,
  markdownForCard,
  markdownForCards,
  plainTextForCard,
  type CardExportInput,
} from "../lib/card-export";

function card(fields: Partial<CardExportInput> & Pick<CardExportInput, "_id" | "title">): CardExportInput {
  return fields;
}

describe("plainTextForCard", () => {
  test("notes use stripped body text", () => {
    expect(plainTextForCard(card({
      _id: "n1",
      title: "Hello",
      kind: "note",
      description: "<p>Room to <strong>think</strong>.</p>",
    }))).toBe("Hello\n\nRoom to think.");
  });

  test("links copy the URL", () => {
    expect(plainTextForCard(card({
      _id: "l1",
      title: "Example",
      kind: "link",
      href: "https://example.com/path",
    }))).toBe("https://example.com/path");
  });

  test("data cards copy the preview", () => {
    expect(plainTextForCard(card({
      _id: "d1",
      title: "table",
      kind: "data",
      mime: "text/csv",
      textPreview: "a,b\n1,2",
    }))).toBe("a,b\n1,2");
  });
});

describe("markdownForCard", () => {
  test("notes become markdown", () => {
    const md = markdownForCard(card({
      _id: "n2",
      title: "Ship",
      kind: "note",
      description: "<p>A <em>quiet</em> board.</p>",
    }));
    expect(md).toContain("# Ship");
    expect(md).toContain("*quiet*");
  });

  test("links become markdown links", () => {
    expect(markdownForCard(card({
      _id: "l2",
      title: "Nook",
      kind: "link",
      href: "https://nook.forsvn.com",
      unfurlTitle: "Nook",
    }))).toBe("[Nook](https://nook.forsvn.com)");
  });

  test("data cards fence the original text", () => {
    const md = markdownForCard(card({
      _id: "d2",
      title: "rows",
      kind: "data",
      mime: "text/csv",
      fileName: "rows.csv",
      textPreview: "a,b\n1,2",
    }));
    expect(md).toContain("```csv");
    expect(md).toContain("a,b\n1,2");
  });

  test("images become markdown images", () => {
    expect(markdownForCard(card({
      _id: "i1",
      title: "cat",
      kind: "image",
      fileName: "cat.png",
      mime: "image/png",
    }))).toBe("![cat.png](cat.png)");
  });
});

describe("clipboardPlanForCard", () => {
  test("notes prefer markdown text", () => {
    const plan = clipboardPlanForCard(card({
      _id: "n3",
      title: "Idea",
      kind: "note",
      description: "<p>Keep it.</p>",
    }));
    expect(plan.text).toContain("Keep it");
    expect(plan.prefersImage).toBe(false);
    expect(plan.url).toBeNull();
  });

  test("links prefer the URL", () => {
    const plan = clipboardPlanForCard(card({
      _id: "l3",
      title: "Site",
      kind: "link",
      href: "https://forsvn.com",
    }));
    expect(plan.url).toBe("https://forsvn.com");
    expect(plan.text).toBe("https://forsvn.com");
  });

  test("images prefer a clipboard image", () => {
    const plan = clipboardPlanForCard(card({
      _id: "i2",
      title: "shot",
      kind: "image",
      mime: "image/jpeg",
      fileName: "shot.jpg",
    }));
    expect(plan.prefersImage).toBe(true);
  });

  test("documents prefer a file clipboard write", () => {
    const plan = clipboardPlanForCard(card({
      _id: "doc1",
      title: "brief",
      kind: "document",
      mime: "application/pdf",
      fileName: "brief.pdf",
    }));
    expect(plan.prefersFile).toBe(true);
  });
});

describe("downloadPlanForCard", () => {
  test("notes save as markdown", () => {
    const plan = downloadPlanForCard(card({
      _id: "n4",
      title: "Meeting",
      kind: "note",
      description: "<p>Bring the board.</p>",
    }));
    expect(plan.filename).toBe("Meeting.md");
    expect(plan.mime).toBe("text/markdown");
    expect(plan.needsBytes).toBe(false);
    expect(plan.textBody).toContain("Bring the board");
  });

  test("links save as markdown", () => {
    const plan = downloadPlanForCard(card({
      _id: "l4",
      title: "Docs",
      kind: "link",
      href: "https://example.com/docs",
    }));
    expect(plan.filename.endsWith(".md")).toBe(true);
    expect(plan.textBody).toContain("https://example.com/docs");
    expect(plan.needsBytes).toBe(false);
  });

  test("images keep png/jpg names", () => {
    const png = downloadPlanForCard(card({
      _id: "i3",
      title: "photo",
      kind: "image",
      mime: "image/png",
      fileName: "photo.png",
    }));
    expect(png.filename).toBe("photo.png");
    expect(png.mime).toBe("image/png");
    expect(png.needsBytes).toBe(true);

    const jpg = downloadPlanForCard(card({
      _id: "i4",
      title: "photo",
      kind: "image",
      mime: "image/jpeg",
      fileName: "holiday.jpg",
    }));
    expect(jpg.filename).toBe("holiday.jpg");
    expect(jpg.mime).toBe("image/jpeg");
  });

  test("documents keep the original filename", () => {
    const plan = downloadPlanForCard(card({
      _id: "doc2",
      title: "spec",
      kind: "document",
      mime: "application/pdf",
      fileName: "spec.pdf",
    }));
    expect(plan.filename).toBe("spec.pdf");
    expect(plan.needsBytes).toBe(true);
  });

  test("csv data saves as csv", () => {
    const plan = downloadPlanForCard(card({
      _id: "d3",
      title: "export",
      kind: "data",
      mime: "text/csv",
      fileName: "export.csv",
      textPreview: "name,count\nalice,2",
    }));
    expect(plan.filename).toBe("export.csv");
    expect(plan.mime).toBe("text/csv");
    expect(plan.needsBytes).toBe(false);
    expect(plan.textBody).toContain("alice,2");
  });

  test("json data saves as json", () => {
    const plan = downloadPlanForCard(card({
      _id: "d4",
      title: "blob",
      kind: "data",
      mime: "application/json",
      fileName: "blob.json",
      textPreview: '{\n  "ok": true\n}',
    }));
    expect(plan.filename).toBe("blob.json");
    expect(plan.mime).toBe("application/json");
  });

  test("video and audio keep original extensions", () => {
    expect(downloadPlanForCard(card({
      _id: "v1",
      title: "clip",
      kind: "video",
      mime: "video/mp4",
      fileName: "clip.mp4",
    })).filename).toBe("clip.mp4");
    expect(downloadPlanForCard(card({
      _id: "a1",
      title: "voice",
      kind: "audio",
      mime: "audio/mpeg",
      fileName: "voice.mp3",
    })).filename).toBe("voice.mp3");
  });
});

describe("downloadBlobForCard", () => {
  test("uses the original blob when present", () => {
    const plan = downloadPlanForCard(card({
      _id: "i5",
      title: "pic",
      kind: "image",
      mime: "image/png",
      fileName: "pic.png",
    }));
    const original = new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" });
    expect(downloadBlobForCard(plan, original)).toBe(original);
  });

  test("falls back to a text file for notes", async () => {
    const plan = downloadPlanForCard(card({
      _id: "n5",
      title: "Draft",
      kind: "note",
      description: "<p>hello</p>",
    }));
    const blob = downloadBlobForCard(plan, null);
    expect(await blob.text()).toContain("hello");
    expect(blob.type).toContain("markdown");
  });
});

describe("every card kind", () => {
  test("has a clipboard plan and a download plan", () => {
    for (const kind of CARD_KINDS) {
      const input = card({
        _id: kind,
        title: kind,
        kind,
        href: kind === "link" ? "https://example.com" : undefined,
        fileName: kind === "note" || kind === "link" ? undefined : `${kind}.bin`,
        mime: kind === "image" ? "image/png" : undefined,
      });
      const download = downloadPlanForCard(input);
      expect(download.filename.length).toBeGreaterThan(0);
      const clip = clipboardPlanForCard(input);
      expect(
        Boolean(clip.text || clip.markdown || clip.url || clip.prefersImage || clip.prefersFile),
      ).toBe(true);
      if (kind === "video" || kind === "audio" || kind === "document") {
        expect(clip.prefersFile).toBe(true);
        expect(download.needsBytes).toBe(true);
      }
      if (kind === "image") expect(clip.prefersImage).toBe(true);
      if (kind === "link") expect(clip.url).toBe("https://example.com");
    }
  });
});

describe("markdownForCards", () => {
  test("joins several cards", () => {
    const joined = markdownForCards([
      card({ _id: "a", title: "One", kind: "note", description: "<p>a</p>" }),
      card({ _id: "b", title: "Two", kind: "link", href: "https://example.com" }),
    ]);
    expect(joined).toContain("# One");
    expect(joined).toContain("https://example.com");
    expect(joined).toContain("---");
  });
});
