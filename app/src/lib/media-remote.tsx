import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { isConvexConfigured } from "./convex";

export interface MediaRemote {
  generateUploadUrl: () => Promise<string>;
  claim: (storageId: string) => Promise<void>;
  unfurl: (url: string) => Promise<{
    ok: true;
    title: string;
    description?: string;
    image?: string;
    favicon?: string;
  } | { ok: false; error: string }>;
  fetchRemoteFile: (url: string) => Promise<{
    ok: true;
    storageId: string;
    mime: string;
    fileName: string;
    fileSize: number;
  } | { ok: false; error: string }>;
}

const MediaRemoteContext = createContext<MediaRemote | null>(null);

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
    <MediaRemoteContext.Provider value={value}>
      {children}
    </MediaRemoteContext.Provider>
  );
}

export function useMediaRemote(): MediaRemote | null {
  return useContext(MediaRemoteContext);
}

export function useStorageUrl(storageId: string | undefined): string | null | undefined {
  // SAFETY: storage ids on signed-in cards are Convex _storage ids.
  const id = storageId as Id<"_storage"> | undefined;
  const url = useQuery(api.files.getUrl, id && isConvexConfigured ? { storageId: id } : "skip");
  return url;
}
