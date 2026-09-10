import { expect, test } from "bun:test";

test("login route module loads", async () => {
  await expect(import("../components/auth/LoginPage")).resolves.toBeDefined();
});
