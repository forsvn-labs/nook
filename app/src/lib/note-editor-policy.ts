export const FLOATING_SURFACE_ATTR = "data-note-editor-portal";

export const FLOATING_SURFACE_SELECTOR = `[${FLOATING_SURFACE_ATTR}]`;

export const EDITOR_FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  '[contenteditable="true"]',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export interface SavePlanInput {
  savedTitle: string;
  savedDescription: string;
  draftTitle: string;
  draftDescription: string;
}

export type SaveField = "title" | "description";

export interface SavePlan {
  updates: Partial<Record<SaveField, string>>;
  hasChanges: boolean;
}

export function planNoteSave({
  savedTitle,
  savedDescription,
  draftTitle,
  draftDescription,
}: SavePlanInput): SavePlan {
  const trimmedTitle = draftTitle.trim();
  const trimmedDescription = draftDescription.trim();
  const updates: Partial<Record<SaveField, string>> = {};
  if (trimmedTitle && trimmedTitle !== savedTitle) {
    updates.title = trimmedTitle;
  }
  if (trimmedDescription !== savedDescription.trim()) {
    updates.description = trimmedDescription;
  }
  return { updates, hasChanges: Object.keys(updates).length > 0 };
}

/**
 * Use the stored body until the editor fires a real change. An editor that
 * cannot round-trip the stored HTML must not rewrite it on dismissal.
 */
export function draftDescriptionForSave({
  editorDirty,
  editorHtml,
  modalDescription,
  savedDescription,
}: {
  editorDirty: boolean;
  editorHtml: string | null | undefined;
  modalDescription: string;
  savedDescription: string;
}): string {
  if (!editorDirty) return savedDescription;
  return editorHtml ?? modalDescription;
}

export type DismissalDecision = "close-now" | "queue-after-save" | "save-then-close";

export function resolveDismissal({
  saveInFlight,
  hasPendingChanges,
}: {
  saveInFlight: boolean;
  hasPendingChanges: boolean;
}): DismissalDecision {
  if (saveInFlight) return "queue-after-save";
  return hasPendingChanges ? "save-then-close" : "close-now";
}

export type LinkValidation =
  | { status: "valid"; url: string }
  | { status: "invalid"; reason: "empty" | "unsafe" };

export function validateLinkUrl(raw: string): LinkValidation {
  const url = raw.trim();
  if (!url) return { status: "invalid", reason: "empty" };
  try {
    const parsed = new URL(url, "https://placeholder.invalid");
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return { status: "invalid", reason: "unsafe" };
    }
  } catch {
    return { status: "invalid", reason: "unsafe" };
  }
  return { status: "valid", url };
}
