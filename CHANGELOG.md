# Nook changelog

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

- Intended live hostname is `nook.forsvn.com`; it has served a placeholder and should not be
  treated as the current product until host recovery lands.
- Shipped multiple boards, a draggable canvas, pan and zoom, search, light and dark themes,
  Convex real-time sync, Better Auth, magic-link email, Google OAuth, and guest migration.
- Retired Plus and Pro plans, upgrade paths, goals, connections, and paid desktop claims from the
  web product.
