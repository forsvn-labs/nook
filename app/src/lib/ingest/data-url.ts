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

export function blobFromDataUrl(raw: string): DecodedDataUrl | null {
  const match = /^data:([^;,]*)((?:;[^;,]+)*)[,]([\s\S]*)$/.exec(raw.trim());
  if (!match) return null;
  const mime = match[1] || "text/plain";
  const meta = match[2] ?? "";
  const payload = match[3] ?? "";
  const isBase64 = /;base64/i.test(meta);
  try {
    if (isBase64) {
      const binary = atob(payload.replace(/\s/g, ""));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return { blob: new Blob([bytes], { type: mime }), mime, text: textFromDecoded(mime, bytes) };
    }
    const decoded = decodeURIComponent(payload);
    const bytes = new TextEncoder().encode(decoded);
    return {
      blob: new Blob([bytes], { type: mime }),
      mime,
      text: textFromDecoded(mime, bytes),
    };
  } catch {
    return null;
  }
}
