import { describe, expect, test } from "bun:test";
import {
  draftDescriptionForSave,
  EDITOR_FOCUSABLE_SELECTOR,
  planNoteSave,
  resolveDismissal,
  validateLinkUrl,
} from "../lib/note-editor-policy";

describe("draftDescriptionForSave", () => {
  const base = {
    savedDescription: "<table><tbody><tr><td>kept</td></tr></tbody></table>",
    modalDescription: "<p>modal</p>",
    editorHtml: "<p>editor</p>",
  };

  test("keeps the stored body until the editor reports a real change", () => {
    expect(draftDescriptionForSave({ ...base, editorDirty: false })).toBe(base.savedDescription);
  });

  test("uses the editor body after a real change", () => {
    expect(draftDescriptionForSave({ ...base, editorDirty: true })).toBe(base.editorHtml);
  });

  test("falls back to the modal body when dirty without editor HTML", () => {
    expect(draftDescriptionForSave({ ...base, editorDirty: true, editorHtml: undefined })).toBe(
      base.modalDescription,
    );
    expect(draftDescriptionForSave({ ...base, editorDirty: true, editorHtml: null })).toBe(
      base.modalDescription,
    );
  });
});

describe("editor focus trap", () => {
  test("focusable selector includes the ProseMirror contenteditable", () => {
    const selectors = EDITOR_FOCUSABLE_SELECTOR.split(",");
    expect(selectors).toContain('[contenteditable="true"]');
    expect(selectors).toContain("button:not([disabled])");
  });
});

describe("planNoteSave", () => {
  const base = {
    savedTitle: "My note",
    savedDescription: "<p>Hello</p>",
  };

  test("reports no changes when draft matches saved content", () => {
    const plan = planNoteSave({ ...base, draftTitle: "My note", draftDescription: "<p>Hello</p>" });
    expect(plan.hasChanges).toBe(false);
    expect(plan.updates).toEqual({});
  });

  test("detects a title change", () => {
    const plan = planNoteSave({ ...base, draftTitle: "Renamed", draftDescription: "<p>Hello</p>" });
    expect(plan.hasChanges).toBe(true);
    expect(plan.updates.title).toBe("Renamed");
    expect(plan.updates.description).toBeUndefined();
  });

  test("ignores whitespace-only titles", () => {
    const plan = planNoteSave({ ...base, draftTitle: "   ", draftDescription: "<p>Hello</p>" });
    expect(plan.hasChanges).toBe(false);
  });

  test("trims the title before comparing and saving", () => {
    const plan = planNoteSave({
      ...base,
      draftTitle: "  My note  ",
      draftDescription: "<p>Hello</p>",
    });
    expect(plan.hasChanges).toBe(false);
  });

  test("detects a description change", () => {
    const plan = planNoteSave({
      ...base,
      draftTitle: "My note",
      draftDescription: "<p>Changed</p>",
    });
    expect(plan.hasChanges).toBe(true);
    expect(plan.updates.description).toBe("<p>Changed</p>");
  });

  test("treats trimmed-equal descriptions as unchanged", () => {
    const plan = planNoteSave({
      ...base,
      draftTitle: "My note",
      draftDescription: "  <p>Hello</p>\n",
    });
    expect(plan.hasChanges).toBe(false);
  });

  test("compares against last-dispatched values, not stale props, to avoid double-saves", () => {
    const dispatched = { ...base, savedDescription: "<p>Hello</p>" };
    const first = planNoteSave({
      ...dispatched,
      draftTitle: "My note",
      draftDescription: "<p>Hello world</p>",
    });
    expect(first.hasChanges).toBe(true);

    // After the save dispatches, lastSaved reflects the new description.
    const afterDispatch = planNoteSave({
      savedTitle: dispatched.savedTitle,
      savedDescription: first.updates.description ?? dispatched.savedDescription,
      draftTitle: "My note",
      draftDescription: "<p>Hello world</p>",
    });
    expect(afterDispatch.hasChanges).toBe(false);
  });
});

describe("resolveDismissal", () => {
  test("closes immediately when nothing is in flight or dirty", () => {
    expect(resolveDismissal({ saveInFlight: false, hasPendingChanges: false })).toBe("close-now");
  });

  test("queues dismissal while a save is in flight, even with pending changes", () => {
    expect(resolveDismissal({ saveInFlight: true, hasPendingChanges: false })).toBe(
      "queue-after-save",
    );
    expect(resolveDismissal({ saveInFlight: true, hasPendingChanges: true })).toBe(
      "queue-after-save",
    );
  });

  test("saves then closes when dirty and idle", () => {
    expect(resolveDismissal({ saveInFlight: false, hasPendingChanges: true })).toBe(
      "save-then-close",
    );
  });
});

describe("validateLinkUrl", () => {
  test("accepts https URLs", () => {
    expect(validateLinkUrl("https://example.com")).toEqual({
      status: "valid",
      url: "https://example.com",
    });
  });

  test("accepts http URLs and trims whitespace", () => {
    expect(validateLinkUrl("  http://example.com/page ")).toEqual({
      status: "valid",
      url: "http://example.com/page",
    });
  });

  test("rejects non-http(s) protocols like javascript:", () => {
    expect(validateLinkUrl("javascript:alert(1)")).toEqual({ status: "invalid", reason: "unsafe" });
    expect(validateLinkUrl("ftp://example.com")).toEqual({ status: "invalid", reason: "unsafe" });
  });

  test("flags empty input so the caller can clear the link instead of erroring", () => {
    expect(validateLinkUrl("   ")).toEqual({ status: "invalid", reason: "empty" });
  });

  test("resolves relative text against an https base as a valid link", () => {
    const result = validateLinkUrl("example.com/page");
    expect(result.status).toBe("valid");
  });
});
