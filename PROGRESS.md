# Nook progress

Updated: 2026-09-18
Owner: Hung
State: live hostname is a guest pasteboard; Convex/auth are not on production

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
- `https://nook.forsvn.com` is the Vercel project `nook` (production deployment
  `dpl_ExAWwvoLz6g2C7rNkBvxMmA6rUGP`). Cloudflare CNAME `nook` →
  `cffb2de73969812d.vercel-dns-017.com` (DNS-only). The Hello-world Worker custom domain is
  detached. There is no Convex backend on this host; cards stay in the browser.
- Web remains free with three boards and fifty cards per board. There is no current paid product.
- The canvas accepts paste, drop, and file chooser payloads and turns them into typed cards
  (note, link, image, video, audio, document, data). Guest media stays in IndexedDB. Guest
  YouTube/Vimeo cards wait for an explicit play. Notifications go through sonner.
- First-run UI is cream paper in light (not OS dark): Fraunces empty state, index-card Nook
  chip, and one Soft Yellow `+ note` / paste control. Dark remains a toggle.
- Production build ships without `BUN_PUBLIC_CONVEX_URL`. Auth still needs Convex dashboard
  secrets when a database exists: `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `ALLOWED_ORIGINS`,
  `FRONTEND_URL`. Do not deploy a fake Convex URL.

## Unshipped — instant canvas

Implemented locally, not on `nook.forsvn.com` until Hung deploys.

- Pan, pinch, and wheel zoom write a live viewport onto the canvas DOM. React is not involved
  during the gesture. Wheel zoom is continuous and cursor-anchored.
- Cards and drop spaces drag in place with pointer capture (`translate3d`). No overlay clone.
  Hover lift is CSS, gated to fine pointers. Command palette opens without a panel animation.
- Drop spaces group cards (⌘G / selection toolbar). Drag a space from its empty area or
  chrome; resize from the corner. Dropping a card onto a space memberships it and grows the
  space if the card sits outside. After the first card, paste / space / note stay in the
  corner chrome.
- Download / share / open a `.nook.json` pack (context menu, ⌘K, and the guest chip). Dropping
  a Nook file onto the canvas imports it. Guest media travels as data URLs. Live share links
  still are not on this host.

## Next action

Convex, sign-in, and cross-device sync wait until there is a database. Deploy the instant
canvas only after Hung authorizes it.
