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
