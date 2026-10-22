import { expect, test } from "bun:test";
import { assertPublicHttpUrl } from "../../convex/ingest";

test.each([
  "http://localhost/file", "http://service.local/file", "http://0.1.2.3/file",
  "http://127.0.0.1/", "http://2130706433/", "http://0x7f000001/",
  "http://10.0.0.1/", "http://172.16.0.1/", "http://192.168.1.2/",
  "http://169.254.169.254/", "http://100.64.0.1/", "http://[::1]/",
  "http://[fd00::1]/", "http://[fe80::1]/", "http://[febf::1]/",
  "http://[::ffff:127.0.0.1]/", "http://[::ffff:7f00:1]/",
  "http://[::ffff:10.0.0.1]/", "http://[::ffff:169.254.169.254]/",
  "file:///etc/passwd", "javascript:alert(1)",
])("server fetch guard rejects a local or unsafe literal: %s", address => {
  expect(() => assertPublicHttpUrl(address)).toThrow();
});

test.each([
  "https://example.com/file", "https://fcdn.example/file", "https://fd.example/file",
  "https://8.8.8.8/", "https://[2001:4860:4860::8888]/", "https://[::ffff:8.8.8.8]/",
])("server fetch guard permits a public URL without making a request: %s", address => {
  expect(assertPublicHttpUrl(address).protocol).toBe("https:");
});
