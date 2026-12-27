#!/usr/bin/env bun
import { build, type BuildConfig } from "bun";
import plugin from "bun-plugin-tailwind";
import { existsSync, readdirSync } from "fs";
import { cp, mkdir, rm } from "fs/promises";
import path from "path";
import { CSS_GZIP_LIMIT, splitCssAssets } from "./tools/css-assets";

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
    } else if (
      value === "none" ||
      value === "linked" ||
      value === "inline" ||
      value === "external"
    ) {
      config.sourcemap = value;
    }
  }
  return config;
}

const formatFileSize = (b: number) => {
  const i = b > 0 ? Math.floor(Math.log(b) / Math.log(1024)) : 0;
  return `${(b / 1024 ** i).toFixed(2)} ${["B", "KB", "MB", "GB"][i]}`;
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
  .map((a) => path.resolve("src", a))
  .filter((dir) => !dir.includes("node_modules"));
console.log(
  `📄 Found ${entrypoints.length} HTML ${entrypoints.length === 1 ? "file" : "files"} to process\n`,
);

// Build all the HTML files
const result = await build({
  entrypoints,
  outdir,
  plugins: [plugin],
  // Keep the cached /fonts/ URLs when Tailwind rebases the imported font rules.
  external: ["./fonts/*"],
  minify: true,
  target: "browser",
  format: "esm",
  splitting: true,
  sourcemap: "none",
  publicPath: "/",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "process.env.BUN_PUBLIC_CONVEX_URL": JSON.stringify(convexUrl),
    "process.env.BUN_PUBLIC_CONVEX_SITE_URL": JSON.stringify(
      process.env.BUN_PUBLIC_CONVEX_SITE_URL ?? "",
    ),
    "process.env.BUN_ENV": JSON.stringify(""),
    "process.env.BUN_TEST": JSON.stringify(""),
    // Catch-all: replace any remaining process.env access from third-party libs
    // (e.g. better-auth checks NEXT_PUBLIC_AUTH_URL, VERCEL_URL, etc.)
    // Specific defines above take precedence over this one.
    "process.env": "{}",
  },
  ...cliConfig, // Merge in any CLI-provided options
});

if (!result.success) {
  console.error("Build failed");
  process.exit(1);
}

// bun's HTML+splitting rewrite can point index.html at a lazy route chunk.
// Pin the module script to the actual JS entry (frontend.tsx) and fail closed
// if that pin cannot be verified — a Terms/login chunk as the module script
// would ship a broken `/`.
const htmlOut = result.outputs.find(
  (output) => output.path.endsWith(`${path.sep}index.html`) || output.path.endsWith("/index.html"),
);
const jsEntries = result.outputs.filter(
  (output) => output.kind === "entry-point" && output.path.endsWith(".js"),
);
if (!htmlOut) {
  console.error("Build did not emit index.html");
  process.exit(1);
}
if (jsEntries.length !== 1) {
  console.error(`Expected exactly one JS entry-point, found ${jsEntries.length}`);
  process.exit(1);
}
{
  const htmlPath = htmlOut.path;
  const entrySrc = `/${path.basename(jsEntries[0].path)}`;
  const html = await Bun.file(htmlPath).text();
  const scriptRe = /(<script type="module"[^>]*src=")(\/chunk-[^"]+\.js)("><\/script>)/;
  const match = html.match(scriptRe);
  if (!match) {
    console.error("index.html has no module script pointing at /chunk-*.js");
    process.exit(1);
  }
  const currentSrc = match[2];
  if (currentSrc !== entrySrc) {
    console.log(`🔗 index.html module entry ${currentSrc} → ${entrySrc}`);
  } else {
    console.log(`🔗 index.html module entry already ${entrySrc}`);
  }
  const entryJs = await Bun.file(jsEntries[0].path).text();
  if (!entryJs.includes("making room for your cards")) {
    console.error(`JS entry ${entrySrc} does not look like the app bootstrap`);
    process.exit(1);
  }

  // Start the entry's static imports with the HTML. Leave editor and route imports on demand.
  const chunks = new Set(
    result.outputs
      .filter((file) => file.kind === "chunk" && file.path.endsWith(".js"))
      .map((file) => `/${path.basename(file.path)}`),
  );
  const imports = new Bun.Transpiler({ loader: "js" }).scanImports(entryJs);
  const required = new Set(
    imports
      .filter((item) => item.kind === "import-statement" && chunks.has(item.path))
      .map((item) => item.path),
  );
  const hints = [...required]
    .map((href) => `<link rel="modulepreload" crossorigin href="${href}">`)
    .join("");
  const script = match[0].replace(currentSrc, entrySrc);
  await Bun.write(htmlPath, html.replace(match[0], script + hints));
}

// Give the fonts and pictures of the themes their own files.
for (const { path: file } of result.outputs.filter((output) => output.path.endsWith(".css"))) {
  const { css, files } = splitCssAssets(await Bun.file(file).text());
  await Promise.all([
    Bun.write(file, css),
    ...[...files].map(([name, bytes]) => Bun.write(path.join(outdir, name), bytes)),
  ]);
  const size = Bun.gzipSync(css).length;
  if (size > CSS_GZIP_LIMIT) {
    console.error(`${path.basename(file)} is ${size} bytes after gzip. Limit: ${CSS_GZIP_LIMIT}`);
    process.exit(1);
  }
  console.log(
    `🎨 ${path.basename(file)}: ${files.size} assets moved out, ${formatFileSize(size)} gzip`,
  );
}

// Copy public/ assets (videos, images, etc.) that aren't ESM-imported
const publicDir = path.join(process.cwd(), "public");
if (existsSync(publicDir)) {
  await cp(publicDir, outdir, { recursive: true });
  console.log("📦 Copied public/ assets to output directory");
}

await cp(
  path.join(process.cwd(), "node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
  path.join(outdir, "pdf.worker.min.mjs"),
);

// Serve each font separately so browsers download only the faces they use.
const fontsSrc = path.join(process.cwd(), "src", "fonts");
const fontsDest = path.join(outdir, "fonts");
if (existsSync(fontsSrc)) {
  const faces = readdirSync(fontsSrc).filter((name) => name.endsWith(".woff2"));
  if (faces.length > 0) {
    await mkdir(fontsDest, { recursive: true });
    await Promise.all(
      faces.map((name) => cp(path.join(fontsSrc, name), path.join(fontsDest, name))),
    );
    console.log(`📦 Copied ${faces.length} woff2 faces to dist/fonts/`);
  }
}

// Older HTML still requests the standalone font stylesheet.
const fontsCssSrc = path.join(process.cwd(), "src", "styles", "fonts.css");
if (existsSync(fontsCssSrc)) {
  await cp(fontsCssSrc, path.join(outdir, "fonts.css"));
  console.log("📦 Copied fonts.css to output directory");
}

// Print the results
const end = performance.now();

const outputTable = result.outputs.map((output) => ({
  File: path.relative(process.cwd(), output.path),
  Type: output.kind,
  Size: formatFileSize(output.size),
}));

console.table(outputTable);
const buildTime = (end - start).toFixed(2);

console.log(`\n✅ Build completed in ${buildTime}ms\n`);
