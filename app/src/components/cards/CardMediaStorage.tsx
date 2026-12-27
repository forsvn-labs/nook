import type { ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

export default function StorageUrl({
  storageId,
  children,
}: {
  storageId: string;
  children: (url: string | null, loading?: boolean) => ReactNode;
}) {
  // SAFETY: signed-in media ids are Convex _storage ids.
  const id = storageId as Id<"_storage">;
  const url = useQuery(api.files.getUrl, { storageId: id });
  return <>{children(url ?? null, url === undefined)}</>;
}
