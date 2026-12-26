import { expect, spyOn, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { materializeBoardPack, parseBoardPack } from "../lib/board-pack";
import { themeBoard } from "../../e2e/theme-board";

const pack = parseBoardPack(JSON.stringify(themeBoard()));
const pdf = pack.notes.find((note) => note.fields.kind === "document");

function importAttachment(payload: string) {
  const blob = { mime: "image/png", dataUrl: `data:application/pdf;base64,${payload}` };
  const notes = [{ ...pdf, blob }];
  return materializeBoardPack({ ...pack, notes }, "guest").blobs[0].blob;
}

test("board import uses the native byte decoder when available", () => {
  const decode = spyOn(Uint8Array, "fromBase64");
  try {
    importAttachment("AP8=");
    expect(decode).toHaveBeenCalledWith("AP8=");
  } finally {
    decode.mockRestore();
  }
});

function importWithoutNativeDecoder(payload: string) {
  const original = Uint8Array.fromBase64;
  try {
    Uint8Array.fromBase64 = undefined;
    return importAttachment(payload);
  } finally {
    Uint8Array.fromBase64 = original;
  }
}

propTest(
  "native and fallback board imports match atob",
  { seed: 4216, maxRuns: 100 },
  property(
    gen.stringOf(gen.constantFrom(..."Aa09+/= \t\r\n\f!_-"), { maxLength: 24 }),
    async (payload) => {
      let binary: string;
      try {
        binary = atob(payload);
      } catch {
        expect(() => importAttachment(payload), "native rejection").toThrow("unreadable file");
        expect(() => importWithoutNativeDecoder(payload), "fallback rejection").toThrow(
          "unreadable file",
        );
        return;
      }
      const expected = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      for (const decode of [importAttachment, importWithoutNativeDecoder]) {
        const blob = decode(payload);
        expect(blob.type, "data URL MIME").toBe("application/pdf");
        expect(new Uint8Array(await blob.arrayBuffer()), decode.name).toEqual(expected);
      }
    },
  )
    .example([""])
    .example(["AAAA"])
    .example(["AP8="])
    .example([" \tA\rB=\n=\f"])
    .example(["//"])
    .example(["AP9="])
    .example(["A"])
    .example(["AA="])
    .example(["AA==="])
    .example(["AA==A"])
    .example(["AA\v=="])
    .example(["AA\u00a0=="])
    .example(["-_=="]),
);
