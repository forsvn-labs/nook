import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { isConvexConfigured } from "@/lib/convex-config";
import { getGuestBlob } from "@/lib/guest-blobs";
import { peekPreviewUrl, rememberPreviewUrl, subscribePreview } from "@/lib/ingest/preview";

const StorageUrl = lazy(() => import("./CardMediaStorage"));

export function CardMedia({
  noteId,
  storageId,
  children,
}: {
  noteId: string;
  storageId?: string;
  children: (src: string | null) => ReactNode;
}) {
  const [guestUrl, setGuestUrl] = useState<string | null>(() => peekPreviewUrl(noteId));

  useEffect(() => {
    let cancelled = false;
    const applyPeek = (id: string) => {
      if (id !== noteId || cancelled) return;
      const peeked = peekPreviewUrl(noteId);
      if (peeked) setGuestUrl(peeked);
    };
    applyPeek(noteId);
    if (!peekPreviewUrl(noteId)) void getGuestBlob(noteId).then((blob) => {
      if (cancelled || !blob) return;
      setGuestUrl(rememberPreviewUrl(noteId, blob));
    }).catch(() => { /* Storage may be unavailable; retain the placeholder. */ });
    const unsubscribe = subscribePreview(applyPeek);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [noteId]);

  if (storageId && isConvexConfigured) {
    return (
      <Suspense fallback={<>{children(guestUrl)}</>}>
        <StorageUrl storageId={storageId}>{children}</StorageUrl>
      </Suspense>
    );
  }
  return <>{children(guestUrl)}</>;
}
