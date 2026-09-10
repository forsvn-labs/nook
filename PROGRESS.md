# Nook progress

Updated: 2026-09-10
Owner: Hung
State: drop-anything canvas in source; live hostname currently serves a placeholder

## Resume here

Read `VISION.md`, this file, `ROADMAP.md`, `app/AGENTS.md`, and the brand files under `brand/`.
Ingest lives in `app/src/lib/ingest/`; typed cards in `app/src/components/cards/`; canvas drop
and paste in `app/src/hooks/use-canvas-ingest.ts`.

## Current state

- Private source is `app/`; `forsvn-labs/nook` is a one-way private deploy mirror.
- `https://nook.forsvn.com` returned plain `Hello world` on 2026-08-28. The Nook client, Convex,
  and Better Auth were not reachable there, so do not call the current hostname live.
- Web remains free with three boards and fifty cards per board. There is no current paid product.
- The canvas accepts paste, drop, and file chooser payloads and turns them into typed cards
  (note, link, image, video, audio, document, data). Guest media stays in IndexedDB; signed-in
  media uses Convex `_storage` with owner-only URLs. Guest YouTube/Vimeo cards wait for an
  explicit play. Notifications go through sonner.
- The production bundle builds with an explicit non-routable Convex build-check URL. A real build
  still requires the deployment's `BUN_PUBLIC_CONVEX_URL`.

## Next action

Recover or reconnect the Vercel project, its real Convex environment, and the hostname. Then build
with that deployment URL and verify authentication plus a card round-trip including a blob. Vercel
has no local login on this machine, so host repair needs deployment credentials.
