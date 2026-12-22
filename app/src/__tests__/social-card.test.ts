import { expect, test } from "bun:test";

const root = new URL("../../", import.meta.url);
const html = await Bun.file(new URL("src/index.html", root)).text();
const meta = (name: string) =>
  html.match(new RegExp(`<meta\\s+(?:property|name)="${name}"\\s+content="([^"]*)"`))?.[1];

test("link previews get a full address, because scrapers do not resolve a relative one", () => {
  expect(meta("og:url")).toBe("https://nook.forsvn.com/");
  expect(meta("og:image")).toBe("https://nook.forsvn.com/og-image.jpg");
  expect(meta("twitter:image")).toBe(meta("og:image"));
  expect(meta("og:image:alt")).toBeTruthy();
});

test("the preview picture has the size that the tags promise and is quick to fetch", async () => {
  const file = Bun.file(new URL("public/og-image.jpg", root));
  const bytes = new DataView(await file.arrayBuffer());
  // Walk the JPEG segments to the frame header, which holds the size.
  let at = 2;
  while (![0xc0, 0xc2].includes(bytes.getUint8(at + 1))) at += 2 + bytes.getUint16(at + 2);
  expect(String(bytes.getUint16(at + 7))).toBe(meta("og:image:width")!);
  expect(String(bytes.getUint16(at + 5))).toBe(meta("og:image:height")!);
  // Some chat apps drop a preview picture above 300 KB.
  expect(file.size).toBeLessThan(300_000);
});
