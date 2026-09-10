/** Superpaste MIME maps observed in production JS. */

export const COMMON_RASTER_MIMES = [
  "image/gif",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/x-png",
] as const;

export const IMAGE_MIMES = [
  "image/avif",
  "image/bmp",
  "image/gif",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/svg+xml",
  "image/vnd.microsoft.icon",
  "image/webp",
  "image/x-icon",
  "image/x-png",
] as const;

const MIME_BY_EXT = {
  txt: "text/plain",
  md: "text/markdown",
  markdown: "text/markdown",
  json: "application/json",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  html: "text/html",
  htm: "text/html",
  xml: "application/xml",
  svg: "image/svg+xml",
  css: "text/css",
  js: "text/javascript",
  mjs: "text/javascript",
  ts: "text/plain",
  tsx: "text/plain",
  jsx: "text/plain",
  py: "text/x-python",
  rb: "text/plain",
  go: "text/plain",
  rs: "text/plain",
  sh: "text/x-shellscript",
  sql: "application/sql",
  yaml: "text/yaml",
  yml: "text/yaml",
  toml: "text/plain",
  ics: "text/calendar",
  vcf: "text/vcard",
  rtf: "application/rtf",
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  bmp: "image/bmp",
  ico: "image/x-icon",
  heic: "image/heic",
  tiff: "image/tiff",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  flac: "audio/flac",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  zip: "application/zip",
  gz: "application/gzip",
  tar: "application/x-tar",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
} as const;

const DOCUMENT_MIMES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

const DATA_MIMES = new Set([
  "application/json",
  "text/csv",
  "text/tab-separated-values",
  "application/xml",
  "text/xml",
  "text/yaml",
  "application/yaml",
  "text/x-python",
  "text/x-shellscript",
  "application/sql",
  "text/css",
  "text/javascript",
  "application/javascript",
]);

const IMAGE_MIME_SET = new Set<string>(IMAGE_MIMES);

export function extFromName(name: string): string {
  const match = /\.([A-Za-z0-9]{1,8})$/.exec(name.trim());
  return match ? match[1].toLowerCase() : "";
}

export function mimeForName(name: string, fallback = "application/octet-stream"): string {
  const ext = extFromName(name);
  for (const [key, mime] of Object.entries(MIME_BY_EXT)) {
    if (key === ext) return mime;
  }
  return fallback;
}

export function extForMime(mime: string): string {
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!type) return "bin";
  for (const [ext, mapped] of Object.entries(MIME_BY_EXT)) {
    if (mapped === type) return ext;
  }
  const subtype = type.split("/")[1];
  if (!subtype) return "bin";
  const cleaned = (subtype.split("+").pop() ?? "").replace(/^x-/, "") || "bin";
  return cleaned.slice(0, 8);
}

export function labelForMime(mime: string): string {
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!type) return "File";
  if (type === "image/svg+xml") return "SVG image";
  if (type === "application/pdf") return "PDF";
  if (type === "application/zip") return "ZIP archive";
  if (type.startsWith("image/")) return `${type.slice(6).toUpperCase()} image`;
  if (type.startsWith("video/")) return `${type.slice(6).toUpperCase()} video`;
  if (type.startsWith("audio/")) return `${type.slice(6).toUpperCase()} audio`;
  if (type.startsWith("text/")) return `${type.slice(5).toUpperCase()} text`;
  return extForMime(type).toUpperCase();
}

export function isImageMime(mime: string): boolean {
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  return IMAGE_MIME_SET.has(type) || type.startsWith("image/");
}

export function isVideoMime(mime: string): boolean {
  return (mime.split(";")[0]?.trim().toLowerCase() ?? "").startsWith("video/");
}

export function isAudioMime(mime: string): boolean {
  return (mime.split(";")[0]?.trim().toLowerCase() ?? "").startsWith("audio/");
}

export function isDocumentMime(mime: string): boolean {
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  return DOCUMENT_MIMES.has(type);
}

export function isDataMime(mime: string): boolean {
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  return DATA_MIMES.has(type);
}

export function isTextLikeMime(mime: string): boolean {
  const type = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!type || type === "application/octet-stream") return true;
  return (
    type.startsWith("text/") ||
    /json|xml|javascript|csv|yaml|sql|x-sh/.test(type)
  );
}

export function looksLikeScreenshotName(name: string): boolean {
  return /^image(?:\.[a-z0-9]{1,8})?$/i.test(name.trim());
}
