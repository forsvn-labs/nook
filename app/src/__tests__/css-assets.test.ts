import { expect, test } from "bun:test";
import { splitCssAssets } from "../../tools/css-assets";

const font = Buffer.alloc(3000, 7);
const fontUrl = `data:font/woff2;base64,${font.toString("base64")}`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path fill="#f00" d="${"M0 0".repeat(400)}"/></svg>`;

test("a large font leaves the CSS and keeps its bytes and its query", () => {
  const { css, files } = splitCssAssets(
    `@font-face{src:url("${fontUrl}") format("woff2");}a{color:red}`,
  );
  expect(css).toMatch(
    /^@font-face\{src:url\("\/asset-[0-9a-f]{16}\.woff2"\) format\("woff2"\);\}a\{color:red\}$/,
  );
  expect([...files.values()]).toEqual([new Uint8Array(font)]);
});

test("every way to write a data URL is found", () => {
  const encoded = encodeURIComponent(svg).replaceAll("(", "%28").replaceAll(")", "%29");
  const base64 = Buffer.from(svg).toString("base64");
  const sources = [
    `url(data:image/svg+xml;base64,${base64})`,
    `url("data:image/svg+xml,${encoded}")`,
    `url('data:image/svg+xml;utf8,${encoded}')`,
    `url("data:image/svg+xml,${svg.replaceAll('"', '\\"').replaceAll("#", "%23")}")`,
  ];
  const { css, files } = splitCssAssets(sources.join(","));
  expect(css).not.toContain("data:");
  expect(files.size).toBe(1);
  expect(new TextDecoder().decode([...files.values()][0])).toBe(svg);
});

test("the same picture used twice becomes one file, and other values stay", () => {
  const small = 'url("data:image/svg+xml,%3Csvg/%3E")';
  const { css, files } = splitCssAssets(`a{b:url("${fontUrl}") ${small}}c{d:url("${fontUrl}")}`);
  expect(files.size).toBe(1);
  expect(css).toContain(small);
  expect(css.match(/asset-/g)).toHaveLength(2);
});

test("an unknown large type stops the build", () => {
  expect(() => splitCssAssets(`url("data:font/ttf;base64,${"A".repeat(4000)}")`)).toThrow(
    "font/ttf",
  );
});
