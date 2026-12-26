import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { isConvexConfigured } from "@/lib/convex-config";
import { getGuestBlob } from "@/lib/guest-blobs";
import { peekPreviewUrl, rememberPreviewUrl, subscribePreview } from "@/lib/ingest/preview";

const StorageUrl = lazy(() => import("./CardMediaStorage"));

export function CardMedia({
  noteId,
  storageId,
  trackLoading = false,
  deferGuest = false,
  children,
}: {
  noteId: string;
  storageId?: string;
  trackLoading?: boolean;
  deferGuest?: boolean;
  children: (src: string | null, loading?: boolean) => ReactNode;
}) {
  // Only callers that distinguish pending from missing need an update on a miss.
  const [guestUrl, setGuestUrl] = useState<string | null | undefined>(() => {
    if (deferGuest) return undefined;
    return peekPreviewUrl(noteId) ?? (trackLoading ? undefined : null);
  });

  useEffect(() => {
    if (deferGuest) return;
    let cancelled = false;
    const applyPeek = (id: string) => {
      if (id !== noteId || cancelled) return;
      const peeked = peekPreviewUrl(noteId);
      if (peeked) setGuestUrl(peeked);
    };
    applyPeek(noteId);
    if (!peekPreviewUrl(noteId)) {
      void getGuestBlob(noteId)
        .then((blob) => {
          if (cancelled || peekPreviewUrl(noteId)) return;
          setGuestUrl(blob ? rememberPreviewUrl(noteId, blob) : null);
        })
        .catch(() => {
          if (!cancelled) setGuestUrl((current) => current ?? null);
        });
    }
    const unsubscribe = subscribePreview(applyPeek);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [noteId, deferGuest]);

  if (storageId && isConvexConfigured) {
    return (
      <Suspense fallback={<>{children(guestUrl ?? null, !guestUrl)}</>}>
        <StorageUrl storageId={storageId}>{children}</StorageUrl>
      </Suspense>
    );
  }
  return <>{children(guestUrl ?? null, guestUrl === undefined)}</>;
}
