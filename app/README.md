# Nook Web

The free web version of **Nook** — a spatial pasteboard where anything you drop or paste becomes a card that stays where you put it.

**Built by [FORSVN](https://forsvn.com)**. Live at
[nook.forsvn.com](https://nook.forsvn.com) as a guest pasteboard (no Convex on production). See
the project `PROGRESS.md` for current host truth.

## What you get on web

- **Spatial canvas** — drop or paste anything onto an infinite board with pan/zoom, no rigid grid.
- **Typed cards** — notes, links, images, video, audio, documents, and data previews.
- **Rich text** — Tiptap editor on note cards (bold, italic, lists, code, links).
- **Multiple boards** — up to 3 boards, 50 cards per board.
- **Real-time sync** — Convex reactive queries; multi-device updates without a refresh button.
- **Auth** — magic-link email + Google OAuth via Better Auth.
- **Light + Dark themes**.

What you **don't** get on web (intentional):
- Paid tiers. The v1 Plus / Pro plans were retired. There is no upgrade path on web.
- Goals / OKRs / note-to-note connections. Those left the codebase with the paid-tier retirement.
- Offline / file-save. Web is cloud-sync-only.

## Tech stack

| Layer | Technology |
|---|---|
| Runtime | [Bun](https://bun.sh) — server, bundler, test runner |
| Frontend | React 19, TypeScript, Tailwind CSS v4 |
| Backend | [Convex](https://www.convex.dev/) — real-time database + serverless functions |
| Auth | [Better Auth](https://www.better-auth.com/) via `@convex-dev/better-auth` (magic-link + Google OAuth) |
| Email | [Resend](https://resend.com/) (magic-link auth — see `convex/mail/`) |
| Editor | [Tiptap](https://tiptap.dev/) 3 |
| State | [Zustand](https://zustand-demo.pmnd.rs/) 5 |
| UI | shadcn/ui (Radix primitives) + [Tabler Icons](https://tabler.io/icons) |
| Fonts | **Fraunces** (display, Medium 500), **General Sans** (body), **JetBrains Mono** (code) — self-hosted in `src/fonts/` |
| Hosting | [Vercel](https://vercel.com/) frontend (live) + Convex backend; Cloudflare Workers Static Assets ready (`wrangler.jsonc`, `bun run build && bunx wrangler deploy`) |

## Layout

```
src/
  index.tsx              # Bun.serve() entry
  index.html             # HTML shell (Bun HTML import)
  frontend.tsx           # React DOM entry
  App.tsx                # Root providers + minimal SPA route switch
  components/
    auth/                # Login and guest-note migration
    board/               # Board list and canvas shell
    canvas/              # Infinite canvas engine, drop overlay, command palette
    cards/               # Typed canvas cards (note/link/image/video/audio/document/data)
    ingest/              # Drop overlay and paste-capture dialog
    notes/               # Sticky note chrome, note editor modal, bulk toolbar
    marketing/           # BoardLimitNudge, NoteLimitNudge (copy says "cards")
    pages/               # Landing page with live mini-canvas, marketing pages
    shared/              # ErrorBoundary, DialogShell
    ui/                  # shadcn/ui primitives (command, context-menu, dialog, sonner, …)
  hooks/
    use-canvas-ingest.ts       # Superpaste-faithful paste/drop/file ingest
    use-canvas-interaction.ts  # Pan, zoom, double-click-to-create
    use-drag-engine.ts         # Card dragging with position updates
    use-marquee-selection.ts   # Multi-select
    use-click-outside.ts
    use-debounce-timer.ts
    use-copy-feedback.ts
  lib/
    store.ts              # Zustand: board and note selection
    canvas-store.ts
    theme.tsx             # ThemeProvider (Light + Dark)
    auth-client.ts        # Better Auth client
    convex.tsx            # ConvexClientProvider
    convex-hooks.ts       # Typed wrappers around useQuery/useMutation
    router.tsx            # Custom SPA router (window.history)
    guest-store.ts        # Guest/anonymous card JSON in localStorage
    guest-migration.ts    # Guest import payload + IndexedDB blob upload on sign-in
    guest-blobs.ts        # IndexedDB blobs for guest media
    ingest/               # Clipboard contract: MIME maps, guessText, drafts, size caps
    toast-store.ts
    mutation-error.ts
  styles/                 # globals, animations, landing, welcome, fonts
  fonts/                  # Self-hosted: Fraunces, General Sans, JetBrains Mono
  assets/logo/            # nook-wordmark.svg, nook-mark-{light,dark}.svg
  __tests__/              # core stores, routes, plans, guest + migration flows

convex/
  schema.ts               # 3 tables: userMemberships, boards, notes
  auth.ts / auth.config.ts
  boards.ts notes.ts
  http.ts                 # /api/auth/* only
  membershipHelpers.ts
  migration.ts cleanupMigration.ts
  mail/                   # Resend transport + magic-link template

shared/
  plans.ts                # Web limit constants (imported by both Convex and frontend)
```

## Setup

```bash
bun install
cp .env.example .env.local     # Fill in Convex URLs
```

Two terminals during development:

```bash
bun run dev:convex             # Convex dev (watches + syncs)
bun run dev                    # https://nook-web.localhost via portless (app port 3002)
bun run dev:app                # Bun server with HMR, no portless (port 3002)
```

## Build & deploy

```bash
bun run build                  # Custom build via build.ts → dist/
bun run deploy:convex          # Deploy Convex to production
```

Vercel auto-deploys `dist/` on push to `main` per `vercel.json`.

Cloudflare Workers Static Assets is configured per `wrangler.jsonc` (assets-only,
`./dist`, SPA fallback). `src/index.tsx` (Bun.serve) is local dev only and never
runs on Cloudflare. Deployed to `https://nook.levinhhungg.workers.dev` via:

```bash
bun run build                  # BUN_PUBLIC_CONVEX_URL unset → guest pasteboard
bunx wrangler deploy           # serve dist/ on Workers; --dry-run validates
```

Cutover to `https://nook.forsvn.com` is pending: attach the custom domain to the
`nook` Worker (dashboard: Workers & Pages → nook → Settings → Domains & Routes),
which takes over the `nook` DNS record from the Vercel CNAME. The vault
Cloudflare credential cannot manage routes/domains (deploy + DNS read only).

`public/_headers` mirrors the `vercel.json` immutable-cache rules for
`/chunk-*` and `/fonts/*`; `build.ts` copies it into `dist/`.

## Environment

### `.env.local`

| Variable | Description |
|---|---|
| `BUN_PUBLIC_CONVEX_URL` | Convex deployment URL (frontend) |
| `CONVEX_URL` | Convex CLI URL |
| `CONVEX_SITE_URL` | Better Auth base (`.convex.site`, not `.convex.cloud`) |
| `CONVEX_DEPLOYMENT` | `dev:project` or `prod:project` |
| `PORT` | Server port (default: 3002; portless pins this via appPort) |

### Convex Dashboard (server-side secrets)

| Variable | Required | Description |
|---|---|---|
| `BETTER_AUTH_SECRET` | Yes | Session signing |
| `RESEND_API_KEY` | Yes | Magic-link auth |
| `GOOGLE_CLIENT_ID` / `_SECRET` | No | Google OAuth |
| `ALLOWED_ORIGINS` | Prod | CORS whitelist |
| `FRONTEND_URL` | Prod | Canonical URL for cross-domain auth |

## Brand

Brand identity, voice, and design tokens live in this mono's `brand/` directory at `../brand/`. `BRAND.md` and `DESIGN.md` are authoritative — read those before making visual decisions.

Brand v3 (current): warm-cream + warm-ink palette, Soft Yellow primary, Dusty Pink secondary, Muted Green accent. Fraunces (display) + General Sans (body) + JetBrains Mono (code). Light + Dark only. No glassmorphism, no gradients, no `backdrop-filter`. Tagline: **"Room to think."** Mark: chibi tiger in morion.

## Scripts

| Command | Description |
|---|---|
| `bun install` | Install dependencies |
| `bun run dev` | Frontend dev server through portless at `https://nook-web.localhost` |
| `bun run dev:convex` | Convex dev server |
| `bun run build` | Production build → `dist/` |
| `bun run start` | Production server |
| `bun run deploy:convex` | Deploy Convex to production |
| `bun test` | Run tests (`src/__tests__/`) |
| `bun run typecheck` | Type-check without emitting files |
| `bun run check` | Type-check, then run all tests |

## License

Proprietary. Built by FORSVN.
