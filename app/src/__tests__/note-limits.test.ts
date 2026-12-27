import { describe, expect, test } from "bun:test";
import {
  descriptionExceedsLimit,
  dropsTablesWithoutSupport,
  hasTableHtml,
  MAX_NOTE_DESCRIPTION,
} from "../../shared/note-limits";

describe("note limits", () => {
  test("accepts the cap itself and rejects one character more", () => {
    expect(descriptionExceedsLimit("a".repeat(MAX_NOTE_DESCRIPTION))).toBe(false);
    expect(descriptionExceedsLimit("a".repeat(MAX_NOTE_DESCRIPTION + 1))).toBe(true);
  });

  test("detects table elements by tag, case-insensitively", () => {
    expect(hasTableHtml("<p>plain</p>")).toBe(false);
    expect(hasTableHtml("<p>table</p><tabletop></tabletop>")).toBe(false);
    expect(hasTableHtml("<table><tbody><tr><td>x</td></tr></tbody></table>")).toBe(true);
    expect(hasTableHtml('<TABLE class="grid"><tr><td>x</td></tr></TABLE>')).toBe(true);
  });

  test("rejects a write that drops a table unless the client supports tables", () => {
    const table = "<table><tbody><tr><td>x</td></tr></tbody></table>";
    expect(dropsTablesWithoutSupport(table, "<p>text</p>", false)).toBe(true);
    expect(dropsTablesWithoutSupport(table, "<p>text</p>", true)).toBe(false);
    expect(dropsTablesWithoutSupport(table, table, false)).toBe(false);
    expect(dropsTablesWithoutSupport("<p>text</p>", "<p>text</p>", false)).toBe(false);
    expect(dropsTablesWithoutSupport(undefined, table, false)).toBe(false);
    expect(dropsTablesWithoutSupport(table, undefined, false)).toBe(false);
  });
});
