#!/usr/bin/env bun
import { build, type BuildConfig } from "bun";
import plugin from "bun-plugin-tailwind";
import { existsSync } from "fs";
import { cp, rm } from "fs/promises";
import path from "path";

// Print help text if requested
if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(`
Usage: bun run build.ts [options]

  --outdir <path>          Output directory (default: "dist")
  --minify                 Enable minification
  --source-map <type>      Sourcemap type: none|linked|inline|external
  --help, -h               Show this help message
`);
  process.exit(0);
}

// Parse only the flags the build actually uses
function parseArgs(): Partial<BuildConfig> {
  const config: Partial<BuildConfig> = {};
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--minify") {
      config.minify = true;
      continue;
    }
    const match = arg.match(/^--(outdir|source-map)(?:=(.+))?$/);
    if (!match) continue;
    const value = match[2] ?? args[++i];
    if (!value) continue;
    if (match[1] === "outdir") {
      config.outdir = value;
    } else if (value === "none" || value === "linked" || value === "inline" || value === "external") {
      config.sourcemap = value;
    }
  }
  return config;
}

const formatFileSize = (b: number) => {
  const i = b > 0 ? Math.floor(Math.log(b) / Math.log(1024)) : 0;
  return `${(b / 1024 ** i).toFixed(2)} ${["B","KB","MB","GB"][i]}`;
};

console.log("\n🚀 Starting build process...\n");

const cliConfig = parseArgs();
const outdir = cliConfig.outdir || path.join(process.cwd(), "dist");

if (existsSync(outdir)) {
  console.log(`🗑️ Cleaning previous build at ${outdir}`);
  await rm(outdir, { recursive: true, force: true });
}

const convexUrl = process.env.BUN_PUBLIC_CONVEX_URL ?? "";
if (convexUrl) {
  console.log(`Convex: ${convexUrl}`);
} else {
  console.log("Convex: unset — guest pasteboard only");
}

const start = performance.now();

// Scan for all HTML files in the project
const entrypoints = [...new Bun.Glob("**.html").scanSync("src")]
  .map(a => path.resolve("src", a))
  .filter(dir => !dir.includes("node_modules"));
console.log(`📄 Found ${entrypoints.length} HTML ${entrypoints.length === 1 ? "file" : "files"} to process\n`);

// Build all the HTML files
const result = await build({
  entrypoints,
  outdir,
  plugins: [plugin],
  minify: true,
  target: "browser",
  format: "esm",
  splitting: false,
  sourcemap: "none",
  publicPath: "/",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "process.env.BUN_PUBLIC_CONVEX_URL": JSON.stringify(convexUrl),
    "process.env.BUN_PUBLIC_CONVEX_SITE_URL": JSON.stringify(process.env.BUN_PUBLIC_CONVEX_SITE_URL ?? ""),
    "process.env.BUN_ENV": JSON.stringify(""),
    "process.env.BUN_TEST": JSON.stringify(""),
    // Catch-all: replace any remaining process.env access from third-party libs
    // (e.g. better-auth checks NEXT_PUBLIC_AUTH_URL, VERCEL_URL, etc.)
    // Specific defines above take precedence over this one.
    "process.env": "{}",
  },
  ...cliConfig, // Merge in any CLI-provided options
});

// Copy public/ assets (videos, images, etc.) that aren't ESM-imported
const publicDir = path.join(process.cwd(), "public");
if (existsSync(publicDir)) {
  await cp(publicDir, outdir, { recursive: true });
  console.log("📦 Copied public/ assets to output directory");
}

// Print the results
const end = performance.now();

const outputTable = result.outputs.map(output => ({
  "File": path.relative(process.cwd(), output.path),
  "Type": output.kind,
  "Size": formatFileSize(output.size),
}));

console.table(outputTable);
const buildTime = (end - start).toFixed(2);

console.log(`\n✅ Build completed in ${buildTime}ms\n`);
