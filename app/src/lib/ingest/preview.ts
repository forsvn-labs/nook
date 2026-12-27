const previewUrls = new Map<string, string>();
const previewListeners = new Set<(id: string) => void>();

export function subscribePreview(listener: (id: string) => void): () => void {
  previewListeners.add(listener);
  return () => {
    previewListeners.delete(listener);
  };
}

export function rememberPreviewUrl(id: string, blob: Blob): string {
  const existing = previewUrls.get(id);
  if (existing) URL.revokeObjectURL(existing);
  const url = URL.createObjectURL(blob);
  previewUrls.set(id, url);
  previewListeners.forEach((listener) => listener(id));
  return url;
}

export function hasPreviewUrls(): boolean {
  return previewUrls.size > 0;
}

export function peekPreviewUrl(id: string): string | null {
  return previewUrls.get(id) ?? null;
}

export function forgetPreviewUrl(id: string): void {
  const existing = previewUrls.get(id);
  if (existing) URL.revokeObjectURL(existing);
  previewUrls.delete(id);
}

export async function uploadBlobToConvex(uploadUrl: string, blob: Blob): Promise<string> {
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": blob.type || "application/octet-stream" },
    body: blob,
  });
  if (!response.ok) throw new Error("Upload failed");
  const payload: unknown = await response.json();
  // SAFETY: Convex storage POST returns `{ storageId }` for a successful upload.
  const record = payload as { storageId?: string };
  if (record.storageId) return record.storageId;
  throw new Error("Upload failed");
}
