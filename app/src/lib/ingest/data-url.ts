export interface DecodedDataUrl {
  blob: Blob;
  mime: string;
  text: string | null;
}

function textFromDecoded(mime: string, bytes: Uint8Array): string | null {
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!type.startsWith("text/") && type !== "application/json" && type !== "application/xml") {
    return null;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function decodeBase64(payload: string) {
  if (Uint8Array.fromBase64) {
    try {
      return Uint8Array.fromBase64(payload);
    } catch {
      // Pasted data can include JavaScript whitespace the native decoder rejects.
    }
  }
  const binary = atob(payload.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function blobFromDataUrl(raw: string): DecodedDataUrl | null {
  const url = raw.trim();
  const match = /^data:([^;,]*)((?:;[^;,]+)*),/.exec(url);
  if (!match) return null;
  const mime = match[1] || "text/plain";
  const meta = match[2] ?? "";
  const payload = url.slice(match[0].length);
  try {
    const bytes = /;base64/i.test(meta)
      ? decodeBase64(payload)
      : new TextEncoder().encode(decodeURIComponent(payload));
    return {
      blob: new Blob([bytes], { type: mime }),
      mime,
      text: textFromDecoded(mime, bytes),
    };
  } catch {
    return null;
  }
}
