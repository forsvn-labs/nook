import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { isConvexConfigured } from "@/lib/convex";
import { getGuestBlob } from "@/lib/guest-blobs";
import { peekPreviewUrl, rememberPreviewUrl, subscribePreview } from "@/lib/ingest/preview";

function StorageUrl({ storageId, children }: { storageId: string; children: (url: string | null) => ReactNode }) {
  // SAFETY: signed-in media ids are Convex _storage ids.
  const id = storageId as Id<"_storage">;
  const url = useQuery(api.files.getUrl, { storageId: id });
  return <>{children(url ?? null)}</>;
}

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
    void getGuestBlob(noteId).then((blob) => {
      if (cancelled || !blob) return;
      setGuestUrl(rememberPreviewUrl(noteId, blob));
    });
    const unsubscribe = subscribePreview(applyPeek);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [noteId]);

  if (storageId && isConvexConfigured) {
    return <StorageUrl storageId={storageId}>{children}</StorageUrl>;
  }
  return <>{children(guestUrl)}</>;
}
