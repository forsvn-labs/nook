import { useMemo, type ReactNode } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { isConvexConfigured } from "./convex-config";
import { MediaRemoteContextProvider, type MediaRemote } from "./media-remote";

export function MediaRemoteProvider({ children }: { children: ReactNode }) {
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const claimFile = useMutation(api.files.claim);
  const unfurlAction = useAction(api.ingest.unfurl);
  const fetchAction = useAction(api.ingest.fetchRemoteFile);

  const value = useMemo<MediaRemote>(() => ({
    generateUploadUrl: () => generateUploadUrl({}),
    claim: (storageId) =>
      // SAFETY: signed-in uploads return Convex _storage ids from the upload POST.
      claimFile({ storageId: storageId as Id<"_storage"> }),
    unfurl: (url) => unfurlAction({ url }),
    fetchRemoteFile: (url) => fetchAction({ url }),
  }), [generateUploadUrl, claimFile, unfurlAction, fetchAction]);

  return (
    <MediaRemoteContextProvider value={value}>
      {children}
    </MediaRemoteContextProvider>
  );
}

export function useStorageUrl(storageId: string | undefined): string | null | undefined {
  // SAFETY: storage ids on signed-in cards are Convex _storage ids.
  const id = storageId as Id<"_storage"> | undefined;
  const url = useQuery(api.files.getUrl, id && isConvexConfigured ? { storageId: id } : "skip");
  return url;
}
