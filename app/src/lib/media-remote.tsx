import { createContext, useContext, type ReactNode } from "react";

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

export function useMediaRemote(): MediaRemote | null {
  return useContext(MediaRemoteContext);
}

export function MediaRemoteContextProvider({
  value,
  children,
}: {
  value: MediaRemote;
  children: ReactNode;
}) {
  return (
    <MediaRemoteContext.Provider value={value}>
      {children}
    </MediaRemoteContext.Provider>
  );
}
