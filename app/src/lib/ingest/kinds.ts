export const CARD_KINDS = [
  "note",
  "link",
  "image",
  "video",
  "audio",
  "document",
  "data",
] as const;

export type CardKind = (typeof CARD_KINDS)[number];

export function isCardKind(value: string): value is CardKind {
  return CARD_KINDS.some((kind) => kind === value);
}

export function cardKindOrNote(value: string | undefined): CardKind {
  if (value && isCardKind(value)) return value;
  return "note";
}
