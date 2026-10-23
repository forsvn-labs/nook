# Nook changelog

## Unreleased

- 22 October review branch: reject malformed portable-board metadata and media
  before import; keep generated IDs and ownership isolated from file contents.
  Flush pending guest cards, spaces, viewport, and editor drafts on navigation;
  surface browser-storage failures with a retry action. Preserve drag cancellation
  and native-share cancellation; enable image previews with keyboard/touch buttons;
  refresh link metadata correctly. Correct private IPv4-mapped IPv6 fetch checks
  and public `fc`/`fd` hostname false positives. Text-card board export avoids
  unnecessary media-database reads. Block HTML files from entering same-origin PDF
  preview through misleading filenames or MIME metadata, including legacy guest
  blobs. Add fixture browser regressions and CI.
  See [review evidence](docs/reviews/2026-10-22.md) and
  [release delivery](https://github.com/forsvn-labs/nook/pull/6).

- Cloudflare Workers Static Assets ready: assets-only `app/wrangler.jsonc`
  (`./dist`, single-page-application fallback) plus `app/public/_headers`
  mirroring the `vercel.json` immutable-cache rules. `bunx wrangler deploy
  --dry-run` passes (48 files, no bindings); `src/index.tsx` stays local-dev
  only. Live host is unchanged (Vercel guest pasteboard).
- Generated the missing PWA/social assets from the brand arch mark
  (`LogoMark`): `favicon-16/32/48`, `apple-touch-icon`, `icon-192/512` plus
  maskable variants, `og-image`, and `twitter-card`. Every URL in
  `index.html` and the web manifest now resolves; `favicon.ico` (tiger) kept.
- Deployed the static build to Workers (`nook.levinhhungg.workers.dev`, version
  `bb921062`): all SPA routes return `index.html` with 200, immutable-cache
  headers apply to `/chunk-*` and `/fonts/*`. Custom-domain cutover done
  2026-10-08: `nook.forsvn.com` serves the Worker (verified byte-identical to
  the workers.dev build); Vercel kept as rollback.

- Pruned 22 low-signal unit tests across 8 files (import-resolution, `cn` wrapper,
  store setter round-trips, selector tautologies, CSS-grep cosmetics, one-shot checks);
  deleted `app/src/__tests__/login-route.test.ts`. 149 tests remain across 18 files;
  typecheck, lint, tests, and build stay green.

- First paint on the guest pasteboard: self-hosted fonts load as `/fonts/*.woff2` files instead of
  inlined data URIs; bun splitting defers Tiptap until a note opens; Convex, Better Auth, and cmdk
  stay off the `/` module graph; hashed `/chunk-*` and `/fonts/*` are immutable-cacheable.

## 2026-09-19

- Instant canvas on `https://nook.forsvn.com`: live pan/zoom, in-place card and space drag,
  drop spaces (⌘G / chrome **space**), and download/open a `.nook.json` pack. Source is
  `27046d4` (PR #3). Vercel production is `dpl_2TSPXh1KurqUfBV3hLksPWQbx2hA`. Guest pasteboard
  still has no Convex database. Live share links are not on this host.

## 2026-09-18

- Restored `https://nook.forsvn.com` onto Vercel project `nook` (production
  `dpl_ExAWwvoLz6g2C7rNkBvxMmA6rUGP`). Cloudflare no longer serves the Hello-world Worker;
  `nook` is a DNS-only CNAME to `cffb2de73969812d.vercel-dns-017.com`. Live is a guest
  pasteboard with no Convex database.

## 2026-09-17

- Pasteboard slice: guests land on a drop-ready board; `/home` is about, not first run.
  Empty canvas is one next action (drop, paste, or click for a note). Every card kind
  copies to the clipboard and saves as a real file, including from the selection toolbar.
  Guest media still stays in IndexedDB until sign-in. Hostname was not restored.
- First-run pasteboard is cream notebook paper with Fraunces and a Soft Yellow `+ note` /
  paste control; light is the default theme. Dark is still a toggle. Opening a note keeps
  a warm paper wash, not a charcoal overlay.
- Verifier follow-up: HTML/markdown tests fail closed without the DOM preload, first-run
  routing and copy/save wiring are locked in tests, and agent docs no longer call the
  web app a SaaS or a paid-tier helper.

## 2026-09-10

- Origin handoff: recover `nook.forsvn.com` on the machine that has Vercel,
  Convex, and Cloudflare. Source is on `forsvn-labs/nook`; do not treat the
  Hello-world hostname as the product.

- Source now treats Nook as a free spatial pasteboard: drop or paste URLs, images, video, audio,
  documents, data, and text onto the canvas to get typed cards. Guest blobs stay in the browser;
  signed-in media uses Convex storage. Limits stay 3 boards and 50 cards, with no paid upgrade
  copy. The public hostname was not restored in this change.
- Review follow-up: owner-only file access, abort guest import on blob upload failure, delete
  Convex storage on permanent board delete, one sonner notification path, and ingest/CSP
  hardening for leftover clipboard types, fetch redirects, and guest click-to-load embeds.

## Current shipped baseline

- Live hostname is `https://nook.forsvn.com` (guest pasteboard; no Convex on production).
  Instant canvas, drop spaces, and `.nook.json` packs are on this host.
- Shipped multiple boards, a draggable canvas, pan and zoom, search, and light and dark themes.
  Convex sync, Better Auth, magic-link email, Google OAuth, and guest migration exist in source
  and are off the live host until there is a database.
- Retired Plus and Pro plans, upgrade paths, goals, connections, and paid desktop claims from the
  web product.
