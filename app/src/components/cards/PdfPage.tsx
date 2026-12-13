import { useEffect, useRef, useState } from "react";
import { IconFile } from "@tabler/icons-react";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";

GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

// Only mounted for a verified PDF. Keep one small raster, never the whole document.
export default function PdfPage({ src }: { src: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pages, setPages] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const task = getDocument({ url: src, maxImageSize: 8_000_000, disableFontFace: true });
    void task.promise
      .then(async (document) => {
        const page = await document.getPage(1);
        if (cancelled || !canvas.current) return;
        const size = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: 240 / Math.max(size.width, size.height) });
        canvas.current.width = viewport.width;
        canvas.current.height = viewport.height;
        await page.render({ canvas: canvas.current, viewport }).promise;
        if (!cancelled) setPages(document.numPages);
      })
      .catch(() => {
        /* The full browser preview is still available. */
      })
      .finally(() => {
        if (!cancelled) void task.destroy();
      });
    return () => {
      cancelled = true;
      void task.destroy();
    };
  }, [src]);
  return (
    <>
      <canvas ref={canvas} hidden={!pages} />
      {pages ? (
        <small>
          {pages} {pages === 1 ? "page" : "pages"}
        </small>
      ) : (
        <IconFile />
      )}
    </>
  );
}
