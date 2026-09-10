/** Read an image blob's pixel aspect without hanging the tab. */

export async function aspectRatioFromBlob(blob: Blob): Promise<number | undefined> {
  const mime = blob.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!mime.startsWith("image/")) return undefined;
  try {
    const bitmap = await createImageBitmap(blob);
    const ratio = bitmap.width / Math.max(1, bitmap.height);
    bitmap.close();
    if (!Number.isFinite(ratio) || ratio < 0.1 || ratio > 10) return undefined;
    return ratio;
  } catch {
    return undefined;
  }
}
