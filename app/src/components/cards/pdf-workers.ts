import { getDocument, PDFWorker } from "pdfjs-dist";
import { isConvexConfigured } from "@/lib/convex-config";

// Keep a few documents parsing in parallel without starting a worker per card.
// PDF.js leaves ownership of an explicitly supplied worker with the caller.
const active = new Map<PDFWorker, number>();

export function acquirePdfWorker() {
  const worker = active.size < 4 ? new PDFWorker() : [...active].sort((a, b) => a[1] - b[1])[0][0];
  active.set(worker, (active.get(worker) ?? 0) + 1);
  let released = false;
  return {
    worker,
    release() {
      if (released) return;
      released = true;
      const count = active.get(worker)!;
      if (count > 1) {
        active.set(worker, count - 1);
      } else {
        active.delete(worker);
        worker.destroy();
      }
    },
  };
}

export function loadPdfPreview(src: string) {
  const options = { url: src, maxImageSize: 8_000_000, disableFontFace: true };
  if (isConvexConfigured || !src.startsWith("blob:")) return getDocument(options);

  const { worker, release } = acquirePdfWorker();
  try {
    const task = getDocument({ ...options, worker });
    let disposed = false;
    return {
      promise: task.promise,
      destroy() {
        if (disposed) return;
        disposed = true;
        // Wait for PDF.js to detach this document before terminating its worker.
        void task.destroy().then(release, release);
      },
    };
  } catch (error) {
    release();
    throw error;
  }
}
