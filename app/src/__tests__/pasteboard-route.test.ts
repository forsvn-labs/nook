import { expect, test } from "bun:test";
import { matchPath } from "../lib/router";

test("the board is the root path, not /home", () => {
  expect(matchPath("/", "/")).toEqual({});
  expect(matchPath("/home", "/")).toBeNull();
  expect(matchPath("/home", "/home")).toEqual({});
});

test("guest board and about page modules load", async () => {
  await expect(import("../components/board/GuestBoard")).resolves.toBeDefined();
  await expect(import("../components/pages/LandingPage")).resolves.toBeDefined();
});
