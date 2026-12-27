import { expect, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { guessText } from "../lib/ingest/guess";

propTest(
  "only the first 12 rows determine table shape",
  { seed: 4217, maxRuns: 100 },
  property(
    gen.constantFrom(",", ";", "\t"),
    gen.constantFrom("\n", "\r\n"),
    gen.int({ min: 10, max: 14 }),
    (separator, newline, rows) => {
      const table = `a${separator}b${newline}`.repeat(rows) + "uneven";
      const expected = separator === "\t" ? "tsv" : "csv";
      expect(guessText(table).ext, "first uneven row").toBe(rows < 12 ? "txt" : expected);
    },
  ),
);

test("only a tab on the first line selects TSV for a comma table", () => {
  expect(guessText("a,b\r\n1,2\t3").ext).toBe("csv");
  expect(guessText("a,b\t3\r\n1,2").ext).toBe("tsv");
});

test("YAML keys after the table sample still take precedence", () => {
  const table = "a,b\n".repeat(12);
  expect(guessText(table + "key: x,y\n".repeat(12)).kind).toBe("yaml");
  expect(guessText(table + "key: x,y\n".repeat(11)).kind).toBe("csv");
});

propTest(
  "YAML whitespace still counts after timestamps and URLs",
  { seed: 4217, maxRuns: 100 },
  property(
    gen.constantFrom(" ", "\t", "\u00a0", "\u2003", "\u2028", "\ufeff"),
    gen.constantFrom("\n", "\r\n"),
    (space, newline) => {
      const rows = ["12:30,https://example.org", "14:00,https://example.net"];
      expect(guessText(rows.join(newline)).ext, "ordinary colons").toBe("csv");
      rows.push(`start:${space}12:30,a`, `end:${space}14:00,b`);
      expect(guessText(rows.join(newline)).kind, "keyed rows").toBe("yaml");
      expect(guessText(`---${newline}key:${newline}${space}value`).kind, "marker").toBe("yaml");
    },
  ),
);

test("tilde and backtick fenced code with comma lines stays Markdown, not CSV", () => {
  expect(guessText("~~~\na,b\n1,2\n~~~").kind).toBe("markdown");
  expect(guessText("```\na,b\n1,2\n```").kind).toBe("markdown");
  expect(guessText("a,b\n1,2").kind).toBe("csv");
});

test("GFM table detection needs matching column counts on the delimiter row", () => {
  expect(guessText("| a | b |\n| --- | --- |").kind).toBe("markdown");
  expect(guessText("a | b\n--- | ---").kind).toBe("markdown");
  expect(guessText("| only |\n| :---: |").kind).toBe("markdown");
  expect(guessText("a | b\n--- |\n---").kind).toBe("text");
  expect(guessText("a | b | c\n--- | ---").kind).toBe("text");
  expect(guessText("a,b\n---\n---").kind).toBe("text");
});
