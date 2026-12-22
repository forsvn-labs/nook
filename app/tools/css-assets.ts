// Bun puts every font and picture that CSS names inside the CSS file, as base64.
// Then the first paint waits for the art of all eight themes. This moves the large
// ones to their own files, so a browser downloads only what the open theme uses.
import { createHash } from "node:crypto";

const extensions = new Map([
  ["font/woff2", "woff2"],
  ["image/svg+xml", "svg"],
]);
/** Below this length a separate request costs more than it saves. */
const INLINE_LIMIT = 1024;
/** The CSS that the first paint waits for, after gzip. All themes inline: about 600 KB. */
export const CSS_GZIP_LIMIT = 120_000;

function decode(url: string) {
  const comma = url.indexOf(",");
  const head = url.slice("data:".length, comma);
  const body = url.slice(comma + 1);
  // Browsers accept a plain "%" here, as in width='100%'. decodeURIComponent throws on it.
  const text = body.replace(/\\(["'\\])/g, "$1").replace(/%(?![0-9a-f]{2})/gi, "%25");
  return {
    type: head.split(";")[0]!,
    bytes: head.endsWith(";base64")
      ? new Uint8Array(Buffer.from(body, "base64"))
      : new TextEncoder().encode(decodeURIComponent(text)),
  };
}

export function splitCssAssets(css: string) {
  const files = new Map<string, Uint8Array>();
  const move = (whole: string, url: string) => {
    if (url.length < INLINE_LIMIT) return whole;
    const { type, bytes } = decode(url);
    const extension = extensions.get(type);
    if (!extension) throw new Error(`No file extension for ${type} in CSS`);
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    const name = `asset-${hash}.${extension}`;
    files.set(name, bytes);
    return `url("/${name}")`;
  };
  return {
    css: css
      .replace(/url\("(data:(?:\\.|[^"\\])*)"\)/g, move)
      .replace(/url\('(data:(?:\\.|[^'\\])*)'\)/g, move)
      .replace(/url\((data:[^"')\s]*)\)/g, move),
    files,
  };
}
