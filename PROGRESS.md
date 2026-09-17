# Nook progress

Updated: 2026-09-17
Owner: Hung
State: drop-anything pasteboard is on a branch; live hostname currently serves a placeholder

## Resume here

Read `VISION.md`, this file, `ROADMAP.md`, `app/AGENTS.md`, and the brand files under `brand/`.
Ingest lives in `app/src/lib/ingest/`; copy/save in `app/src/lib/card-export.ts`; typed cards in
`app/src/components/cards/`; canvas drop and paste in `app/src/hooks/use-canvas-ingest.ts`.
Pull `forsvn-labs/nook` on the machine that has Vercel, Convex, and Cloudflare.

## Current state

- Private source is `app/`; origin is `forsvn-labs/nook`. Guests land on a board they can drop
  into. `/home` is a quiet about page, not the first run.
- Every card kind can copy (text, URL, markdown, image/file when the Clipboard API allows) and
  save as a real file. The same actions sit on a small selection toolbar. Tests now fail if the
  DOM preload is missing or if `/` is pointed back at the about page.
- `https://nook.forsvn.com` still returns plain `Hello world` (Cloudflare). Apex `forsvn.com`
  is the Vercel landing project. There is no Nook Vercel project yet. `nook.forsvn.com` is not
  a Vercel domain.
- Web remains free with three boards and fifty cards per board. There is no current paid product.
- The canvas accepts paste, drop, and file chooser payloads and turns them into typed cards
  (note, link, image, video, audio, document, data). Guest media stays in IndexedDB; signed-in
  media uses Convex `_storage` with owner-only URLs. Guest YouTube/Vimeo cards wait for an
  explicit play. Notifications go through sonner.
- First-run UI is cream paper in light (not OS dark): Fraunces empty state, index-card Nook
  chip, and one Soft Yellow `+ note` / paste control. Dark remains a toggle.
- Production build requires a real `BUN_PUBLIC_CONVEX_URL`. Auth also needs Convex dashboard
  secrets: `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `ALLOWED_ORIGINS`, `FRONTEND_URL`. Do not
  deploy a fake Convex URL.

## Next action

On the machine with host logins: create the Vercel project from `app/`, point it at a real
Convex production deployment, then CNAME `nook.forsvn.com` off the Cloudflare Hello-world
record onto Vercel. Verify guest canvas, auth, and a signed-in card plus blob.
