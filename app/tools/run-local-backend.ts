/** A fresh, loopback-only Convex backend. Never reads the application's .env. */
import { cp, mkdtemp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const app = resolve(import.meta.dir, "..");
await mkdir(resolve(app, "test-results"), { recursive: true });
const root = await mkdtemp(resolve(app, "test-results/local-transport-"));
const env = { ...process.env, CONVEX_AGENT_MODE: "anonymous", NOOK_LOCAL_FIXTURE_ROOT: root };
for (const key of Object.keys(env))
  if (key.startsWith("CONVEX_") && key !== "CONVEX_AGENT_MODE") delete env[key];
const cli = resolve(app, "node_modules/convex/bin/main.js");
let backend: ReturnType<typeof Bun.spawn> | undefined;
try {
  for (const item of ["convex", "shared", "package.json"])
    await cp(resolve(app, item), resolve(root, item), { recursive: true });
  await cp(
    resolve(app, "fixtures/local-backend/fixture.ts.txt"),
    resolve(root, "convex/fixture.ts"),
  );
  // Fail if either port belongs to another process. Do not stop someone else's server.
  for (const port of [3230, 3231, 3232]) {
    const probe = Bun.listen({ hostname: "127.0.0.1", port, socket: { data() {} } });
    probe.stop(true);
  }
  backend = Bun.spawn(
    [
      "bun",
      cli,
      "dev",
      "--local-cloud-port",
      "3230",
      "--local-site-port",
      "3231",
      "--typecheck",
      "disable",
      "--codegen",
      "disable",
      "--tail-logs",
      "disable",
    ],
    { cwd: root, env, stdout: "pipe", stderr: "pipe" },
  );
  let ready = false,
    diagnostic = "";
  const consume = async (stream: ReadableStream<Uint8Array>) => {
    for await (const bytes of stream) {
      const text = new TextDecoder().decode(bytes);
      diagnostic = (diagnostic + text).slice(-8000);
      if (diagnostic.includes("Convex functions ready")) ready = true;
    }
  };
  void consume(backend.stdout);
  void consume(backend.stderr);
  for (let i = 0; i < 1800 && !ready; i++) {
    assert.equal(backend.exitCode, null, "Local backend stopped before ready");
    await Bun.sleep(100);
  }
  assert.ok(ready, "Local backend did not become ready in 180 seconds");
  for (const [key, value] of [
    ["BETTER_AUTH_SECRET", crypto.randomUUID() + crypto.randomUUID()],
    ["FRONTEND_URL", "http://localhost:3002"],
  ]) {
    const command = Bun.spawn(["bun", cli, "env", "set", key, value], {
      cwd: root,
      env,
      stdout: "ignore",
      stderr: "pipe",
    });
    assert.equal(await command.exited, 0, `Failed to set local ${key}`);
  }
  console.log("PASS fresh anonymous local backend (no cloud project)");
  const checks = Bun.spawn(["bun", resolve(app, "tools/transport-check.ts")], {
    cwd: app,
    env,
    stdout: "inherit",
    stderr: "inherit",
  });
  assert.equal(await checks.exited, 0, "Local transport assertions failed");
} finally {
  if (backend && backend.exitCode === null) {
    backend.kill("SIGINT");
    await backend.exited;
  }
  await rm(root, { recursive: true, force: true });
}
