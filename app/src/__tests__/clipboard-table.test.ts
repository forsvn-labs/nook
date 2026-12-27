import { expect, spyOn, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { textVariants } from "../lib/ingest/clipboard";

propTest(
  "CSV and TSV keep the rich variant without parsing the HTML table",
  { seed: 4246, maxRuns: 50 },
  property(gen.constantFrom(",", ";", "\t"), gen.int({ min: 2, max: 20 }), (separator, rows) => {
    const plain = `a${separator}b\r\n`.repeat(rows);
    const html = `<table>${"<tr><td>a</td><td>b</td></tr>".repeat(rows)}</table>`;
    const parse = spyOn(DOMParser.prototype, "parseFromString");
    try {
      const variants = textVariants(plain, html);
      expect(
        variants.map(({ key, text }) => [key, text]),
        "variant contents",
      ).toEqual([
        ["primary", plain],
        ["plain", plain],
        ["html", html],
      ]);
      expect(parse, "redundant HTML parse").not.toHaveBeenCalled();
    } finally {
      parse.mockRestore();
    }
  }).example([",", 2]),
);

test("a table in HTML alone still adds escaped CSV", () => {
  const html = "<table><tr><td>a,b</td><td>c</td></tr></table>";
  const variants = textVariants("cells", html);
  expect(variants.find((variant) => variant.key === "csv")?.text).toBe('"a,b",c');
});
