// Limits shared by ingest, the editor, and Convex mutations.
export const MAX_NOTE_DESCRIPTION = 100_000;

export const NOTE_TOO_LONG_MESSAGE =
  "That note is too long to save. Nook keeps note text under 100,000 characters. Shorten it and try again.";

export const NOTE_TABLE_GUARD_MESSAGE =
  "This note has a table. Reload the page to edit it without losing the table.";

export function descriptionExceedsLimit(description: string): boolean {
  return description.length > MAX_NOTE_DESCRIPTION;
}

export function hasTableHtml(html: string): boolean {
  return /<table(?:\s|>)/i.test(html);
}

/** Reject a description write that would drop a table unless the client can preserve tables. */
export function dropsTablesWithoutSupport(
  previous: string | undefined,
  next: string | undefined,
  clientSupportsTables: boolean,
): boolean {
  if (next === undefined || clientSupportsTables) return false;
  return hasTableHtml(previous ?? "") && !hasTableHtml(next);
}
