import { resolve, sep } from "node:path";

const root = resolve(process.env.NOOK_PREVIEW_DIR ?? "dist");
const fixtureBuild = await Bun.build({ entrypoints: ["e2e/storage-entry.ts"], target: "browser", outdir: "test-results", naming: "storage-fixture.js" });
if (!fixtureBuild.success) throw new Error("Storage fixture build failed");
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(process.env.NOOK_PREVIEW_PORT ?? 4179),
  async fetch(request) {
    const pathname = decodeURIComponent(new URL(request.url).pathname);
    const path = resolve(root, `.${pathname}`);
    if (!path.startsWith(`${root}${sep}`) && path !== root) return new Response(null, { status: 403 });
    const file = Bun.file(path);
    return new Response(await file.exists() && pathname !== "/" ? file : Bun.file(resolve(root, "index.html")));
  },
});
console.log(`Nook fixture preview: ${server.url}`);
