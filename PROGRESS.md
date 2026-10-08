# Nook progress

Updated: 2026-10-08
Owner: Hung
State: live hostname is a guest pasteboard on a Cloudflare Worker; Convex/auth are not on production

## Resume here

Read `VISION.md`, this file, `ROADMAP.md`, `app/AGENTS.md`, and the brand files under `brand/`.
Ingest lives in `app/src/lib/ingest/`; copy/save in `app/src/lib/card-export.ts`; typed cards in
`app/src/components/cards/`; canvas drop and paste in `app/src/hooks/use-canvas-ingest.ts`.
Canvas engine: live viewport in `app/src/lib/canvas-store.ts`, spaces in
`app/src/lib/group-store.ts`, portable boards in `app/src/lib/board-pack.ts`.
Live URL is `https://nook.forsvn.com`. Production build ships a guest pasteboard when
`BUN_PUBLIC_CONVEX_URL` is unset.

## Current state

- Private source is `app/`; origin is `forsvn-labs/nook`. Guests land on a board they can drop
  into. `/home` is a quiet about page, not the first run.
- Every card kind can copy (text, URL, markdown, image/file when the Clipboard API allows) and
  save as a real file. The same actions sit on a small selection toolbar. Tests now fail if the
  DOM preload is missing or if `/` is pointed back at the about page.
- `https://nook.forsvn.com` is the Cloudflare Worker `nook` (Workers Static Assets,
  `app/wrangler.jsonc`, version `bb921062`), verified byte-identical to
  `https://nook.levinhhungg.workers.dev`. The Vercel project `nook` is bypassed
  (kept as rollback). There is no Convex backend on this host; cards stay in
  the browser.
- Instant canvas is live: pan/zoom write a DOM transform, cards and spaces drag in place,
  drop spaces group cards, and guests can download or open a `.nook.json` pack. Live share
  links still are not on this host.
- First-paint work is in source, not on the live host yet: fonts as files, bun splitting so
  the editor is a real lazy chunk, Convex/Better Auth/cmdk off the guest `/` entry, and
  immutable cache headers for hashed chunks and fonts. Do not deploy from this progress note.
- Web remains free with three boards and fifty cards per board. There is no current paid product.
- The canvas accepts paste, drop, and file chooser payloads and turns them into typed cards
  (note, link, image, video, audio, document, data). Guest media stays in IndexedDB. Guest
  YouTube/Vimeo cards wait for an explicit play. Notifications go through sonner.
- First-run UI is cream paper in light (not OS dark): Fraunces empty state, index-card Nook
  chip, and Soft Yellow `+ note` / paste / space. Dark remains a toggle.
- Production build ships without `BUN_PUBLIC_CONVEX_URL`. Auth still needs Convex dashboard
  secrets when a database exists: `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `ALLOWED_ORIGINS`,
  `FRONTEND_URL`. Do not deploy a fake Convex URL.

## Next action

Test suite is pruned to signal: 149 tests across 18 files after removing 22 low-signal
unit cases (no E2E exists, so behavior-level unit coverage is retained). `bun run check`
and `bun run build` are green on branch `codex/prune-low-signal-tests-20260925`.

Review and ship the Unreleased first-paint payload work. Convex, sign-in, and cross-device
sync wait until there is a database.
