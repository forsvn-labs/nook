import { expect, spyOn, test } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { blobFromDataUrl } from "../lib/ingest/data-url";

test("a base64 paste uses the native byte decoder when available", () => {
  const decode = spyOn(Uint8Array, "fromBase64");
  try {
    blobFromDataUrl("data:image/png;base64,AP8=");
    expect(decode).toHaveBeenCalledWith("AP8=");
  } finally {
    decode.mockRestore();
  }
});

function withoutNativeDecoder(url: string) {
  const original = Uint8Array.fromBase64;
  try {
    Uint8Array.fromBase64 = undefined;
    return blobFromDataUrl(url);
  } finally {
    Uint8Array.fromBase64 = original;
  }
}

propTest(
  "base64 pastes match atob after removing JavaScript whitespace",
  { seed: 4248, maxRuns: 300 },
  property(
    gen.stringOf(gen.constantFrom(..."Aa09+/= \t\r\n\f\v\u00a0\u2028\ufeff!_-"), { maxLength: 36 }),
    async (payload) => {
      const url = "  data:Text/Plain;charset=UTF-8;BASE64," + payload;
      let binary: string;
      try {
        binary = atob(payload.replace(/\s/g, ""));
      } catch {
        expect(blobFromDataUrl(url), "native rejection").toBeNull();
        expect(withoutNativeDecoder(url), "fallback rejection").toBeNull();
        return;
      }
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      for (const decode of [blobFromDataUrl, withoutNativeDecoder]) {
        const decoded = decode(url);
        expect(decoded?.mime, "original MIME").toBe("Text/Plain");
        expect(decoded.blob.type, "blob MIME").toBe("text/plain");
        expect(new Uint8Array(await decoded.blob.arrayBuffer()), decode.name).toEqual(bytes);
      }
    },
  )
    .example([""])
    .example(["AP9="])
    .example(["//"])
    .example(["A\vP\u00a08\ufeff="])
    .example(["A\rB=\u2028=\n"])
    .example(["AA="])
    .example(["AA==="])
    .example(["AA==A"])
    .example(["AAAA="])
    .example(["-_=="]),
);

test("data URL headers, UTF-8 and percent escapes keep their paste semantics", () => {
  const plain = blobFromDataUrl(" data:,a%2Cb,\n%E2%9C%93 ");
  expect(plain?.mime).toBe("text/plain");
  expect(plain?.text).toBe("a,b,\n✓");
  expect(blobFromDataUrl("data:application/json;base64,4pyT")?.text).toBe("✓");
  expect(blobFromDataUrl("data:application/xml;base64,/w==")?.text).toBeNull();
  expect(blobFromDataUrl("data:image/png;base64,QQ==")?.text).toBeNull();
  expect(blobFromDataUrl("data:;base64,QQ==")?.text).toBe("A");
  for (const invalid of ["data:,bad%2", "data:;base64", "data:text/plain;;base64,QQ=="]) {
    expect(blobFromDataUrl(invalid), invalid).toBeNull();
  }
});
