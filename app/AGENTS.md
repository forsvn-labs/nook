# Nook Web

Spatial pasteboard. Bun + React 19 + Convex backend.

**Product:** Nook by FORSVN
**Version:** 0.1.0

## What This App Does

Nook web is the product — a spatial pasteboard where users drop or paste anything onto an infinite canvas and get a typed card. Web is free. Every visitor can try the canvas with zero sign-up friction. Note cards are rich-text (Tiptap editor). The web client uses Convex for real-time sync + collab and Better Auth for authentication.

**Product role:**
- **Web is free.** No Plus / Pro / subscription tiers. All paid tiers retired in commit `56cc726 refactor: retire paid tiers`. If old code references them (`cleanupMigration.ts` field names), it's residue scheduled for deletion after the prod migration runs.
- **First run is the board.** `/` is a drop-ready canvas for guests. `/home` is an about page, not the landing.
- **Copy and save live on every card.** `src/lib/card-export.ts` plans clipboard and download payloads per kind.
- **Usage limits are real** (3 boards, 50 cards/board) and should be framed plainly as current web limits. Never "upgrade to Pro" or route users to desktop.
- **Payments are removed.** Web does not take payments; there is no webhook handler, billing folder, or checkout flow.

## Repo Layout

### Code

```
src/
  index.tsx                    → Bun.serve() entry (HTTP server + video streaming)
  index.html                   → HTML shell (Bun HTML import)
  frontend.tsx                 → React DOM entry
  App.tsx                      → Root providers + minimal SPA route switch
  components/
    auth/                      → Login and guest-note migration
    board/                     → Board list and canvas shell
    canvas/                    → Infinite canvas engine, drop spaces, command palette, zoom controls
    cards/                     → Typed canvas cards (note/link/image/video/audio/document/data)
    ingest/                    → Drop overlay and paste-capture dialog
    notes/                     → Sticky note chrome, note editor modal, bulk toolbar
    marketing/                 → BoardLimitNudge, NoteLimitNudge (copy says "cards")
    pages/                     → Landing page, marketing pages
    shared/                    → ErrorBoundary, DialogShell
    ui/                        → shadcn/ui primitives (command, context-menu, dialog, sonner, …)
  hooks/
    use-canvas-ingest.ts       → Superpaste-faithful paste/drop/file ingest onto the canvas
    use-canvas-interaction.ts  → Live pan/zoom (DOM transform, no React during gesture)
    use-drag-engine.ts         → In-place card and space dragging, pointer capture
    use-board-pack.ts          → Download/share/open a `.nook.json` board pack
    use-marquee-selection.ts   → Rectangular selection of multiple notes
    use-click-outside.ts       → Click-outside detection
    use-click-outside.ts       → Click-outside detection
    use-debounce-timer.ts      → Debounced auto-save
    use-copy-feedback.ts       → Copy-to-clipboard with toast
  lib/
    store.ts                   → Zustand: board and note selection
    canvas-store.ts            → Live viewport (DOM) + committed React canvas state
    group-store.ts             → Local drop spaces / card groups per board
    board-pack.ts              → Portable `.nook.json` export/import
    theme.tsx                  → ThemeProvider (light | dark — nature retired in v2)
    auth-client.ts             → Better Auth client instance
    convex.tsx                 → ConvexClientProvider
    convex-hooks.ts            → Typed Convex React hooks (useQuery, useMutation wrappers)
    router.tsx                 → Custom SPA router (window.history, no library)
    guest-store.ts             → Guest/anonymous card JSON in localStorage
    guest-migration.ts         → Guest import payload + IndexedDB blob upload on sign-in
    guest-blobs.ts             → IndexedDB blobs for guest media (never sent until sign-in)
    ingest/                    → Clipboard contract: MIME maps, guessText, drafts, size caps
    card-export.ts             → Copy/download plans for every card kind
    card-fields.ts             → Shared card payload fields for Convex + guest store
    media-remote.tsx           → Signed-in Convex upload/unfurl/fetch (do not mount on guest)
    toast-store.ts             → Toast notification state
    mutation-error.ts          → Convex mutation error → toast
    note-context.tsx           → React context for currently-open note editor
    safe-redirect.ts           → Safe URL redirect utility
    types.ts                   → Re-exports Convex Doc<> types
    constants.ts               → UI constants
    utils.ts                   → cn() helper, utilities
  styles/                      → CSS: globals, animations, landing page, welcome, fonts, trash
  fonts/                       → Self-hosted woff2: Fraunces (v3 display), General Sans (400–700 body), JetBrains Mono (code). Clash Display fully removed.
  assets/logo/                 → nook-wordmark.svg + nook-mark-{light,dark}.svg
  __tests__/                   → Tests: core stores, routes, plans, guest + migration flows

convex/
  schema.ts                    → Tables: userMemberships, boards, notes (3 only — goals/goalCheckIns/connections retired with paid tiers)
  auth.ts                      → Better Auth setup (email + Google OAuth)
  auth.config.ts               → Auth provider config
  boards.ts                    → Board CRUD (queries + mutations, auth-gated)
  notes.ts                     → Card CRUD + bulk ops (auth-gated)
  files.ts                     → Convex `_storage` upload URL + getUrl
  ingest.ts                    → Unfurl and fetch-remote-file actions
  http.ts                      → HTTP router: /api/auth/* only (LS webhook removed with paid tiers)
  config.ts                    → Allowed origins, CORS config
  convex.config.ts             → Convex app config (better-auth integration)
  membershipHelpers.ts         → Shared clamps, email normalize, PLAN_LIMITS re-export
  migration.ts                 → Data migration scripts
  cleanupMigration.ts          → One-shot cleanup of deprecated LS fields (delete after prod run)
  mail/
    magicLink.ts               → Resend: magic-link auth email
    send.ts                    → Resend transport
    shell.ts                   → Email layout shell

shared/
  plans.ts                     → `{ free: { maxBoards: 3, maxNotesPerBoard: 50 } }` — web limits
```

### Marketing & Brand

Brand and marketing assets live in this mono's `brand/` directory (`nook/brand/`) — **authoritative** source of truth for brand, voice, positioning, and design tokens. Path from this app: `../brand/`.

```
../brand/
  BRAND.md                     → Narrative: story, voice, archetype, positioning, tagline, touchpoints
  DESIGN.md                    → Specification: tokens, palettes, typography, components, motion, Platform Icon Specs
  logo/ · font/ · inspiration/
```

**Source-of-truth rule:** `../brand/BRAND.md` and `DESIGN.md` are authoritative. The 2026-04-26 brand-normalization pass landed v3 tokens across the codebase; product code is now in sync with the brand spec. Do not duplicate brand values into this file.

## Tech Stack

- **Runtime:** Bun (server, bundler, test runner)
- **Frontend:** React 19, TypeScript, Tailwind CSS v4
- **Backend:** Convex (real-time database + serverless functions)
- **Auth:** Better Auth via `@convex-dev/better-auth` (email/password + Google OAuth)
- **Payments:** None. Nook web is free.
- **Editor:** Tiptap (starter-kit + link, placeholder, task-item, task-list, typography, underline)
- **State:** Zustand 5 (UI state) + Convex reactive queries (server state)
- **UI:** shadcn/ui (Radix primitives), class-variance-authority, Tabler Icons
- **Fonts:** **Fraunces** (display, 500 default, `SOFT` axis ≥60), General Sans (body, 400–700), JetBrains Mono (code) — all self-hosted in `src/fonts/`. No Clash Display residue — v2 cleanup landed.
- **Hosting:** Vercel (frontend static) + Convex (backend)
- **CI:** GitHub Actions (`deploy-convex.yml` — auto-deploy Convex on push)

## Brand Identity (v3 — source of truth: `../brand/`)

Values here are excerpts for quick reference. `../brand/DESIGN.md` is authoritative — any conflict, trust the brand file. Previous tokens (hue 263 purple, Muted Ink Blue hue 256, Libre Baskerville, Clash Display, Nature theme, glassmorphism, tagline "Break the page.") are **retired**; don't reintroduce them.

- **Name & tagline:** Nook — a small, cozy room to think in. Tagline: **"Room to think."**
- **Archetype:** Caregiver (70%) + Everyperson (30%). Warm, unhurried, plainspoken, humble, kind without cloying.
- **Palette (Light):** Warm cream `#F6EFE2` background · Warm Ink `#2A2724` text · Card `#FBF6EC` · Primary Soft Yellow `#F7D774` (hue 95) · Secondary Dusty Pink `#E8B7B0` · Accent Muted Green `#A3BFA0` · Border Warm Ink `#40392F`
- **Palette (Dark):** Warm charcoal `#252220` background · Warm cream `#EFE6D4` text · Card `#302B27` · Primary Soft Yellow `#F7D774` holds · Secondary Dusty Pink `#E0A9A1` · Accent Muted Green `#94AE90`
- **Typography:** **Fraunces** Medium (500) for display (all marketing headlines, empty-state headlines, onboarding titles — `SOFT ≥60`, `opsz` matched to size); General Sans for body (400 default, 500 caption) — all UI labels, forms, buttons, tooltips; JetBrains Mono for code/timestamps.
- **Themes:** Light + Dark only. Nature theme retired — Pro has no visual differentiator on web because there is no Pro tier.
- **Mark:** Chibi tiger in morion. Full-artwork PNG for favicon 48px+, PWA 192 / 512, OG cards. Simplified morion silhouette for favicon 16–32px. SVG assets in `src/assets/logo/`.
- **Base radius:** 0.875rem (14px). Sticky notes override to 6px (`calc(var(--radius) - 0.5rem)`) — handled objects, not surfaces.
- **Material:** matte paper + hairline 1.5–2px warm-ink borders. **No glassmorphism, no `backdrop-filter`, no translucency, no gradients, no color-tinted shadows.**
- **Color distribution:** 60% cream / 30% cards + neutral / 10% Soft Yellow + Dusty Pink + Muted Green.
- **Atmosphere:** cozy, earnest, unhurried, handmade. Think "well-kept notebook on a wooden table in afternoon light."

## Data Model (Convex)

Three tables only. Goals, goal check-ins, and note-to-note connections were retired alongside paid tiers.

- **userMemberships** — `userId`, `email` (indexed by email)
- **boards** — `userId`, `name` (indexed by user)
- **notes** — spatial cards: `kind` plus optional media/unfurl/href payload; missing `kind` is a note. Indexed by user and by `(board, trashed)`.
- **files.ts / ingest.ts** — `_storage` upload URLs, link unfurl, and remote file fetch (auth required). Do not import `src/` from Convex.

## Key Patterns

- All data access through Convex queries/mutations — every function auth-gated via `getAuthUserId()`
- `shared/plans.ts` is the single source of truth for plan limits (imported by both Convex and frontend)
- `convex-hooks.ts` wraps Convex `useQuery`/`useMutation` with typed helpers
- `handleMutationError()` wraps mutations with logging + toast
- Canvas uses custom drag engine + marquee selection (no library)
- Custom SPA router in `router.tsx` using `window.history` — no React Router
- `BUN_PUBLIC_*` prefix makes env vars available in frontend at build time
- **Web is free.** The v1 14-day reverse trial is retired. The v2 paid tiers are retired. The only enforcement on web is the 3-boards / 50-cards-per-board ceiling.
- **Payments are removed.** The web codebase has no webhook handler, billing folder, or checkout URLs.
- Path alias `@/*` → `src/*`

## Development

```bash
bun install                    # Install deps

# Two terminals:
bun run dev:convex             # Terminal 1: Convex dev (watches + syncs)
bun run dev                    # Terminal 2: https://nook-web.localhost via portless (app port 3002)
bun run dev:app                # Raw Bun server without portless (PORT defaults to 3002)

bun test                       # Run tests (Bun's built-in runner, discovers src/__tests__/)
bun run typecheck              # TypeScript without emitting files
bun run check                  # Typecheck + tests
bun run build                  # Custom build via build.ts → dist/
bun run start                  # Production server (NODE_ENV=production bun src/index.tsx)
bun run deploy:convex          # Deploy Convex to production
```

`bun run check` is typecheck + oxlint + tests (DOM preload). `bun run build` writes `dist/` and ships a guest pasteboard when `BUN_PUBLIC_CONVEX_URL` is unset. Vercel deploys `dist/` per `vercel.json`.

## Environment Variables

### `.env.local` (loaded by Bun automatically)

- `BUN_PUBLIC_CONVEX_URL` — Convex deployment URL (frontend-accessible)
- `CONVEX_URL` — Convex CLI URL
- `CONVEX_SITE_URL` — Better Auth base URL (`.convex.site`, not `.convex.cloud`)
- `CONVEX_DEPLOYMENT` — Target: `dev:project` or `prod:project`
- `PORT` — Server port (default: 3002; portless pins this via appPort)

### Convex Dashboard (server-side secrets)

- `BETTER_AUTH_SECRET` — Required. Session signing.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — Optional. Google OAuth.
- `RESEND_API_KEY` — Required for magic-link auth (see `convex/mail/`).
- `ALLOWED_ORIGINS` — Required in prod. CORS whitelist.
- `FRONTEND_URL` — Required in prod. Canonical frontend URL.

## Conventions

- Bun for everything — no Node.js, npm, vite, express, dotenv
- `Bun.serve()` with HTML imports for frontend bundling
- shadcn/ui components in `src/components/ui/` with Tabler Icons (not Lucide)
- Tailwind CSS v4 with CSS variables (no tailwind.config.js)
- Convex functions are the only data access layer — no direct DB access from frontend
- `shared/` directory for code shared between Convex and frontend
- Read `../brand/DESIGN.md` for the complete design system before building UI

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones.
When updating this file, preserve this bar for all agents and keep entries concise.
