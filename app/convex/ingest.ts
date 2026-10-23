import { v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { authComponent } from "./auth";

const FETCH_TIMEOUT_MS = 12_000;
const MAX_FETCH_BYTES = 25 * 1024 * 1024;
const MAX_REDIRECTS = 8;

function normalizeHost(host: string): string {
  return host.replace(/^\[|\]$/g, "").toLowerCase();
}

function isPrivateOrLocalHost(host: string): boolean {
  const h = normalizeHost(host);
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return true;
  if (h.startsWith("0.") || h === "255.255.255.255") return true;
  if (h === "::" || h === "::1" || h === "0:0:0:0:0:0:0:1") return true;
  if (h.startsWith("127.")) return true;
  if (h.startsWith("10.")) return true;
  if (h.startsWith("192.168.")) return true;
  if (h.startsWith("169.254.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  const cgnat = h.match(/^100\.(\d+)\./);
  if (cgnat) {
    const second = Number(cgnat[1]);
    if (second >= 64 && second <= 127) return true;
  }
  // URL canonicalizes mapped IPv4 literals into two hexadecimal IPv6 words.
  // Decode them before applying IPv4 rules, including after each redirect.
  const mapped = h.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (mapped) {
    const high = parseInt(mapped[1], 16);
    const low = parseInt(mapped[2], 16);
    return isPrivateOrLocalHost(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }
  if (h.includes(":")) {
    return h.startsWith("fc") || h.startsWith("fd") || /^fe[89ab][0-9a-f]:/.test(h);
  }
  return false;
}

export function assertPublicHttpUrl(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("That doesn't look like a web address.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https links can be fetched.");
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    throw new Error("That address stays on this device.");
  }
  return parsed;
}

function metaContent(html: string, keys: string[]): string | undefined {
  for (const key of keys) {
    const property = new RegExp(
      `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
      "i",
    );
    const contentFirst = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
      "i",
    );
    const match = html.match(property) ?? html.match(contentFirst);
    if (match?.[1]) return decodeHtml(match[1]);
  }
  return undefined;
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function faviconHref(html: string, pageUrl: URL): string | undefined {
  const match =
    html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i) ??
    html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*icon[^"']*["']/i);
  if (!match?.[1]) return new URL("/favicon.ico", pageUrl).href;
  try {
    return new URL(match[1], pageUrl).href;
  } catch {
    return undefined;
  }
}

function fileNameFromUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const last = url.pathname.split("/").filter(Boolean).pop();
    if (last && /\.[A-Za-z0-9]{1,8}$/.test(last)) return decodeURIComponent(last);
    const host = url.hostname.replace(/^www\./, "").replace(/\./g, "-");
    return last ? `${host}-${decodeURIComponent(last)}` : host;
  } catch {
    return "download";
  }
}

function abortError(): Error {
  const error = new Error("Aborted");
  error.name = "AbortError";
  return error;
}

function isRedirectStatus(status: number): boolean {
  return status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
}

async function followPublicRedirects(
  url: string,
  signal: AbortSignal,
  headers?: HeadersInit,
): Promise<{ response: Response; url: URL }> {
  let current = assertPublicHttpUrl(url);
  for (let hop = 0; hop < MAX_REDIRECTS; hop += 1) {
    const response = await fetch(current.href, {
      signal,
      redirect: "manual",
      headers,
    });
    if (isRedirectStatus(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error("We couldn't follow that link.");
      current = assertPublicHttpUrl(new URL(location, current).href);
      continue;
    }
    return { response, url: current };
  }
  throw new Error("That link redirected too many times.");
}

async function readBounded(
  response: Response,
  maxBytes: number,
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  if (signal.aborted) throw abortError();
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > maxBytes) {
      throw new Error("That file is larger than Nook will fetch.");
    }
    return buffer;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    if (signal.aborted) {
      await reader.cancel();
      throw abortError();
    }
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("That file is larger than Nook will fetch.");
    }
    chunks.push(value);
  }
  const out = new ArrayBuffer(total);
  const view = new Uint8Array(out);
  let offset = 0;
  for (const chunk of chunks) {
    view.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function fetchPublic(
  url: string,
  maxBytes: number,
  headers?: HeadersInit,
): Promise<{ body: ArrayBuffer; mime: string; url: URL; ok: boolean; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const { response, url: finalUrl } = await followPublicRedirects(url, controller.signal, headers);
    const lengthHeader = response.headers.get("content-length");
    const claimed = lengthHeader ? Number(lengthHeader) : 0;
    if (claimed > maxBytes) {
      throw new Error("That file is larger than Nook will fetch.");
    }
    const body = await readBounded(response, maxBytes, controller.signal);
    return {
      body,
      mime: response.headers.get("content-type") ?? "",
      url: finalUrl,
      ok: response.ok,
      status: response.status,
    };
  } finally {
    clearTimeout(timer);
  }
}

export const unfurl = action({
  args: { url: v.string() },
  handler: async (ctx, args) => {
    await authComponent.getAuthUser(ctx);
    assertPublicHttpUrl(args.url);
    try {
      const fetched = await fetchPublic(args.url, 400_000, {
        Accept: "text/html,application/xhtml+xml",
      });
      if (!fetched.ok) {
        return { ok: false as const, error: `The page answered ${fetched.status}.` };
      }
      if (!fetched.mime.includes("html") && !fetched.mime.includes("text/plain")) {
        return { ok: false as const, error: "That link isn't a web page we can unfurl." };
      }
      const html = new TextDecoder().decode(fetched.body);
      const title =
        metaContent(html, ["og:title", "twitter:title"]) ??
        html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim();
      return {
        ok: true as const,
        title: title ? decodeHtml(title).slice(0, 200) : fetched.url.hostname,
        description: metaContent(html, ["og:description", "twitter:description", "description"])?.slice(0, 400),
        image: metaContent(html, ["og:image", "twitter:image"]),
        favicon: faviconHref(html, fetched.url),
      };
    } catch (error) {
      const aborted = error instanceof Error && error.name === "AbortError";
      return {
        ok: false as const,
        error: aborted ? "That page took too long to answer." : "We couldn't read that page.",
      };
    }
  },
});

export const fetchRemoteFile = action({
  args: { url: v.string() },
  handler: async (ctx, args) => {
    const user = await authComponent.getAuthUser(ctx);
    const fileUrl = assertPublicHttpUrl(args.url);
    try {
      const fetched = await fetchPublic(args.url, MAX_FETCH_BYTES);
      if (!fetched.ok) {
        return { ok: false as const, error: `The file answered ${fetched.status}.` };
      }
      const headerMime = fetched.mime.split(";")[0]?.trim() ?? "";
      const name = fileNameFromUrl(fetched.url.href || fileUrl.href);
      const mime = headerMime && headerMime !== "text/html" ? headerMime : "application/octet-stream";
      const blob = new Blob([fetched.body], { type: mime });
      const storageId = await ctx.storage.store(blob);
      await ctx.runMutation(internal.files.recordOwnership, {
        userId: user._id,
        storageId,
      });
      const extMatch = /\.([A-Za-z0-9]{1,8})$/.exec(name);
      const fileName = extMatch ? name : `${name}.bin`;
      return {
        ok: true as const,
        storageId,
        mime,
        fileName,
        fileSize: fetched.body.byteLength,
      };
    } catch (error) {
      const aborted = error instanceof Error && error.name === "AbortError";
      const blocked = error instanceof Error && error.message === "That address stays on this device.";
      return {
        ok: false as const,
        error: aborted
          ? "Fetching that file took too long."
          : blocked
            ? "That address stays on this device."
            : "The host blocked the fetch. The link card is still here.",
      };
    }
  },
});
