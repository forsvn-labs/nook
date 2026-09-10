import { isAudioMime, isImageMime, isVideoMime } from "./mime";

export const IMAGE_BLOB_CAP = 12 * 1024 * 1024;
export const MEDIA_BLOB_CAP = 25 * 1024 * 1024;
export const OTHER_BLOB_CAP = 10 * 1024 * 1024;

export function blobCapForMime(mime: string): number {
  if (isImageMime(mime)) return IMAGE_BLOB_CAP;
  if (isVideoMime(mime) || isAudioMime(mime)) return MEDIA_BLOB_CAP;
  return OTHER_BLOB_CAP;
}

export function sizeRefusalMessage(mime: string, bytes: number): string {
  const cap = blobCapForMime(mime);
  if (isVideoMime(mime) || isAudioMime(mime)) {
    return `That clip is ${formatMb(bytes)}. Nook keeps videos and audio under ${formatMb(cap)} so this tab stays calm.`;
  }
  if (isImageMime(mime)) {
    return `That image is ${formatMb(bytes)}. Nook keeps pictures under ${formatMb(cap)}.`;
  }
  return `That file is ${formatMb(bytes)}. Nook keeps other files under ${formatMb(cap)}.`;
}

function formatMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  const shown = mb >= 10 ? String(Math.round(mb)) : mb.toFixed(1);
  return `${shown} MB`;
}
