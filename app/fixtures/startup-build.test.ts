import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("the guest HTML preloads each required JavaScript module once and keeps optional modules on demand", async () => {
  const outdir = await mkdtemp(join(tmpdir(), "nook-startup-test-"));
  try {
    const build = Bun.spawnSync([process.execPath, "build.ts", "--outdir", outdir], {
      cwd: join(import.meta.dir, ".."),
      env: { ...process.env, BUN_PUBLIC_CONVEX_URL: "", BUN_PUBLIC_CONVEX_SITE_URL: "" },
    });
    expect(build.exitCode, build.stderr.toString()).toBe(0);

    const html = await Bun.file(join(outdir, "index.html")).text();
    const head = new DOMParser().parseFromString(html, "text/html").head;
    const entry = head.querySelector('script[type="module"]')?.getAttribute("src");
    if (!entry) throw new Error("The build did not emit a module entry.");
    const js = await Bun.file(join(outdir, entry)).text();
    expect(js).toContain("making room for your cards");
    const imports = new Bun.Transpiler({ loader: "js" }).scanImports(js);
    const required = new Set(
      imports.filter((item) => item.kind === "import-statement").map((item) => item.path),
    );
    // Bun 1.4+ inlines shared bootstrap code into the entry chunk (0 static imports);
    // whenever static chunks are emitted, index.html must modulepreload every one of them
    // while leaving optional routes and editors as dynamic imports.
    expect(imports.some((item) => item.kind === "dynamic-import")).toBe(true);

    const links = Array.from(head.querySelectorAll('link[rel="modulepreload"]'));
    expect(links.map((link) => link.getAttribute("href")).sort()).toEqual([...required].sort());
    for (const link of links) {
      expect(link.hasAttribute("crossorigin")).toBe(true);
      expect(await Bun.file(join(outdir, link.getAttribute("href")!)).exists()).toBe(true);
    }
  } finally {
    await rm(outdir, { recursive: true, force: true });
  }
}, 30_000);
