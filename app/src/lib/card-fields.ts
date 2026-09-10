import type { CardKind } from "./ingest/kinds";

export interface CardFields {
  kind?: CardKind;
  mime?: string;
  fileName?: string;
  fileSize?: number;
  storageId?: string;
  href?: string;
  htmlAlt?: string;
  unfurlTitle?: string;
  unfurlDescription?: string;
  unfurlImage?: string;
  unfurlFavicon?: string;
  aspectRatio?: number;
  textPreview?: string;
}

export const CARD_FIELD_KEYS = [
  "kind",
  "mime",
  "fileName",
  "fileSize",
  "storageId",
  "href",
  "htmlAlt",
  "unfurlTitle",
  "unfurlDescription",
  "unfurlImage",
  "unfurlFavicon",
  "aspectRatio",
  "textPreview",
] as const satisfies ReadonlyArray<keyof CardFields>;
