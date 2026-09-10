import { serve } from "bun";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import index from "./index.html";

const port = Number(process.env.PORT ?? 3002);
const isProd = process.env.NODE_ENV === "production";

// ── Static public/ assets ────────────────────────────────────────────────────
// The bundler only emits ESM-imported assets, so runtime-referenced files in
// public/ (favicons, PWA icons, manifest, OG cards, the /icon-512.png tiger
// mascot) need explicit routes. In production Vercel serves public/ at the root;
// these routes make `bun src/index.tsx` (dev + `bun run start`) behave the same,
// instead of 404ing every /public path locally.
const publicDir = join(import.meta.dir, "..", "public");
const publicRoutes: Record<string, () => Response> = {};
if (existsSync(publicDir)) {
  for (const name of readdirSync(publicDir)) {
    const filePath = join(publicDir, name);
    if (statSync(filePath).isFile()) {
      publicRoutes[`/${name}`] = () => new Response(Bun.file(filePath));
    }
  }
}

// ── Server ──────────────────────────────────────────────────────────────────

const server = serve({
  port,
  routes: {
    // Exact public-asset paths take precedence over the SPA catch-all below.
    ...publicRoutes,
    "/*": index,
  },
  development: !isProd && {
    hmr: true,
    console: true,
  },
  // Bun automatically serves bundled assets with correct content-types.
  // For production high-traffic: put a CDN (Cloudflare/Vercel) in front
  // which adds gzip/brotli compression and edge caching automatically.
  // Hashed chunk filenames (e.g. chunk-bj62chgn.js) enable immutable caching.
});

if (!isProd) {
  console.log(`Server running at ${server.url}`);
}
