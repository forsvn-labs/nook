import { test, expect } from "bun:test";
import { matchPath } from "../lib/router";

test("matchPath resolves a single-param pattern", () => {
  expect(matchPath("/b/:shareId", "/b/abc123")).toEqual({ shareId: "abc123" });
});

test("matchPath returns null when the segment count differs", () => {
  expect(matchPath("/b/:shareId", "/b")).toBeNull();
  expect(matchPath("/b/:shareId", "/b/abc/extra")).toBeNull();
});

test("matchPath enforces static segments", () => {
  expect(matchPath("/b/:shareId", "/x/abc")).toBeNull();
  expect(matchPath("/terms", "/terms")).toEqual({});
  expect(matchPath("/terms", "/thanks")).toBeNull();
});

test("matchPath decodes URI-encoded param values", () => {
  expect(matchPath("/b/:shareId", "/b/hello%20world")).toEqual({
    shareId: "hello world",
  });
});

test("matchPath rejects malformed URI encoding", () => {
  expect(matchPath("/b/:shareId", "/b/%")).toBeNull();
});

test("matchPath ignores trailing slashes", () => {
  expect(matchPath("/b/:shareId", "/b/abc/")).toEqual({ shareId: "abc" });
});

test("share route matches a realistic id format", () => {
  const shareId = "kh2abc_def-123";
  expect(matchPath("/b/:shareId", `/b/${shareId}`)).toEqual({ shareId });
});
