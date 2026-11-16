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
- **Optional real-time sync** — Convex reactive queries when a backend is configured. Production currently runs as a browser-local guest canvas.
- **Optional auth** — magic-link email + Google OAuth via Better Auth when a backend is configured.
- **Light + Dark themes**.

What you **don't** get on web (intentional):

- Paid tiers. The v1 Plus / Pro plans were retired. There is no upgrade path on web.
- Goals / OKRs / note-to-note connections. Those left the codebase with the paid-tier retirement.
- A desktop offline workspace. The guest canvas keeps cards in browser storage and can download/open portable `.nook.json` boards.

## Tech stack

| Layer    | Technology                                                                                                                                                                   |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime  | [Bun](https://bun.sh) — server, bundler, test runner                                                                                                                         |
| Frontend | React 19, TypeScript, Tailwind CSS v4                                                                                                                                        |
| Backend  | [Convex](https://www.convex.dev/) — real-time database + serverless functions                                                                                                |
| Auth     | [Better Auth](https://www.better-auth.com/) via `@convex-dev/better-auth` (magic-link + Google OAuth)                                                                        |
| Email    | [Resend](https://resend.com/) (magic-link auth — see `convex/mail/`)                                                                                                         |
| Editor   | [Tiptap](https://tiptap.dev/) 3                                                                                                                                              |
| State    | [Zustand](https://zustand-demo.pmnd.rs/) 5                                                                                                                                   |
| UI       | shadcn/ui (Radix primitives) + [Tabler Icons](https://tabler.io/icons)                                                                                                       |
| Fonts    | **Fraunces** (display, Medium 500), **Be Vietnam Pro** (body), **Source Code Pro** (code) — self-hosted in `src/fonts/`, full Vietnamese diacritic coverage                  |
| Hosting  | [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) (live) + Convex backend; Vercel project kept as rollback (`vercel.json` intact) |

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
    guest-store.ts        # Guest card actions and cross-tab refresh
    guest-database.ts     # IndexedDB card transactions and edit recovery journal
    guest-migration.ts    # Guest import payload + IndexedDB blob upload on sign-in
    guest-blobs.ts        # IndexedDB blobs for guest media
    ingest/               # Clipboard contract: MIME maps, guessText, drafts, size caps
    toast-store.ts
    mutation-error.ts
  styles/                 # globals, animations, landing, welcome, fonts
  fonts/                  # Self-hosted: Fraunces, Be Vietnam Pro, Source Code Pro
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
bun install --frozen-lockfile
bun run hooks:install          # Enable the checked-in pre-push hook for this repo
bun run dev:app                # Guest canvas; no backend or credentials needed
# For an authorized test backend only:
# cp .env.example .env.local   # Fill in its actual Convex URLs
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

Cutover to `https://nook.forsvn.com` is done (custom domain on the `nook`
Worker; content verified byte-identical to the workers.dev build). Vercel is
kept as rollback. The vault Cloudflare credential cannot manage
routes/domains (deploy + DNS read only), so domain changes need the dashboard.

`public/_headers` mirrors the `vercel.json` immutable-cache rules for
`/chunk-*` and `/fonts/*`; `build.ts` copies it into `dist/`.

## Environment

### `.env.local`

| Variable                | Description                                                 |
| ----------------------- | ----------------------------------------------------------- |
| `BUN_PUBLIC_CONVEX_URL` | Convex deployment URL (frontend)                            |
| `CONVEX_URL`            | Convex CLI URL                                              |
| `CONVEX_SITE_URL`       | Better Auth base (`.convex.site`, not `.convex.cloud`)      |
| `CONVEX_DEPLOYMENT`     | `dev:project` or `prod:project`                             |
| `PORT`                  | Server port (default: 3002; portless pins this via appPort) |

### Convex Dashboard (server-side secrets)

| Variable                       | Required | Description                         |
| ------------------------------ | -------- | ----------------------------------- |
| `BETTER_AUTH_SECRET`           | Yes      | Session signing                     |
| `RESEND_API_KEY`               | Yes      | Magic-link auth                     |
| `GOOGLE_CLIENT_ID` / `_SECRET` | No       | Google OAuth                        |
| `ALLOWED_ORIGINS`              | Prod     | CORS whitelist                      |
| `FRONTEND_URL`                 | Prod     | Canonical URL for cross-domain auth |

## Brand

Brand identity, voice, and design tokens live in this mono's `brand/` directory at `../brand/`. `BRAND.md` and `DESIGN.md` are authoritative — read those before making visual decisions.

Brand v3 (current): warm-cream + warm-ink palette, Soft Yellow primary, Dusty Pink secondary, Muted Green accent. Fraunces (display) + Be Vietnam Pro (body) + Source Code Pro (code). Light + Dark only. No glassmorphism, no gradients, no `backdrop-filter`. Tagline: **"Room to think."** Mark: chibi tiger in morion.

## Scripts

| Command                        | Description                                                          |
| ------------------------------ | -------------------------------------------------------------------- |
| `bun install`                  | Install dependencies                                                 |
| `bun run dev`                  | Frontend dev server through portless at `https://nook-web.localhost` |
| `bun run dev:convex`           | Convex dev server                                                    |
| `bun run build`                | Production build → `dist/`                                           |
| `bun run start`                | Production server                                                    |
| `bun run deploy:convex`        | Deploy Convex to production                                          |
| `bun test`                     | Run tests (`src/__tests__/`)                                         |
| `bun run typecheck`            | Type-check without emitting files                                    |
| `bun run typecheck:local`      | Full local typecheck with pinned tsrs                                |
| `bun run format:check`         | Check formatting with oxfmt                                          |
| `bun run hooks:install`        | Enable changed-file format/lint and full consumer types before push  |
| `bun run verify`               | Type-check, lint, then run unit/integration tests                    |
| `bun run test:e2e`             | Run desktop/mobile fixture browser tests against a built `dist/`     |
| `node tools/measure-export.ts` | Measure 50-text-card export latency and IndexedDB opens              |

## License

Proprietary. Built by FORSVN.

## Regression checks

From `app`, run `bun install --frozen-lockfile`, `bun run verify`, `bun run build`,
then `bun run test:e2e`. Local browser tests use installed Google Chrome. On CI,
run `bunx playwright install --with-deps chromium firefox webkit` first. Tests launch a loopback
static server and block external browser requests. They never log in or write to
a production backend.

Browser traces, screenshots, and JSON results default to
`/tmp/nook-review-20261022/`; set `NOOK_TEST_OUTPUT` and `NOOK_TEST_REPORT` to choose
another output directory. The GitHub regression workflow uploads these artifacts.
Use `NOOK_PREVIEW_DIR=/absolute/path/to/dist` to test a preserved baseline build.
The browser test matrix uses desktop Chrome and Pixel 7 emulation, plus targeted
Firefox and WebKit storage cases. It does not
substitute for physical iOS/Safari or screen-reader testing. `e2e/canvas.e2e.ts`
covers paste placement, selection, keyboard nudge and delete with undo, resize,
drag while the view scrolls, and toolbar layout. Mouse-only cases skip on the
mobile project.

Canvas shortcuts: paste with Cmd/Ctrl+V lands under the pointer in free space.
Shift-click or Space selects a card. With a selection, arrow keys move cards
(Shift moves 40px), Delete removes them with one undo, Escape clears, and
Cmd/Ctrl+A selects all. Arrow keys on a focused resize grip resize the card.

The portable-file import limit is 128 MB for the complete board file, with the
existing per-media size caps applied to decoded attachments. Malformed imports
are rejected before card creation. Guest cards commit through IndexedDB transactions. Editor changes first enter a
synchronous local journal and replay on reload. The original localStorage board
remains untouched for recovery; already-open old tabs do not write the new database.
Groups and viewport remain separate, so complete board-wide crash atomicity and
concurrent space edits are not guaranteed. Browser eviction and OS/power loss are
not covered by renderer-crash tests. Download important boards as a portable copy.

See [the review record](../docs/reviews/2026-10-22.md) for exact coverage, measured
performance, known backend gaps, and the review branch's delivery state.

## Disposable signed-in fixture

Run `bun test fixtures/convex.test.ts`. It uses convex-test 0.0.38, the real
application handlers, the Better Auth component, and synthetic user/session rows.
No service, provisioning, credentials, email, OAuth, or production writes are used.
The fixture checks auth refusal, owner isolation, media claims/references, atomic
migration refusal, valid limits, and retry after a lost response. It does not model
real Convex scheduling or prove provider login or network retry behavior.

## Storage rollout and recovery

The new `nook-guest-state` database reads `nook_guest_notes` only when it has no
committed state. It never deletes or overwrites that legacy key. Close old tabs
before editing; old-version edits stay in their old board and are not merged into
the new database. Export those old-tab cards before reload if they must be kept.
A rollback must preserve the new database and `nook_guest_edit_` journal keys.
Restore this version or export its board before rolling back; an old build cannot
read the new database. Do not clear site data to repair a storage error.

Guest media uses `nook.media.bytes.v1` records in the existing `nook-guest-blobs`
database (version 1). Each record holds exact ArrayBuffer bytes and the Blob MIME.
Existing Blob records remain readable and are not rewritten. Close old tabs before
using this build: older code cannot read new byte records. Before rollback, export
important boards using this build. Keep the database intact and restore this build
to recover new-format media; do not clear site data. No automatic conversion or
repair runs. The portable board format is unchanged.

Guest media bytes are staged before card metadata. A process interruption can
leave unused bytes; cleanup never removes blobs during guest migration. No
automatic destructive repair runs. Duplicate edits replay once per writer sequence.
Different card fields merge; competing edits of the same field use commit order.
Optional support is linked from `/home` to the owner's existing GitHub Sponsors
page. It adds no account, payment form, tracking, paid tier, or feature restriction.

### Real local backend transport

Run `bun tools/run-local-backend.ts` from `app/`. It copies backend source into a
fresh ignored directory, runs the installed Convex CLI in anonymous local mode,
and removes the temporary database after the assertions. Ports 3230–3232 must
be free. First use downloads the official backend. No cloud project, production
environment, email service, or OAuth credentials are used.

The checks cover real HTTP magic-link verification, cookie sessions, Convex JWTs,
ownership, concurrent field writes and capacity, migration rollback and lost
responses, uploads, shared media references, scheduler commit/rollback, and logout.
The internal verification-token lookup substitutes for email delivery. The
scheduler probe tests the backend primitive; Nook has no application scheduled
jobs. These checks do not prove external email/OAuth identity or cross-device sync.

Run `bun run test:e2e --project=firefox --project=webkit` for the targeted engine
matrix. The 2026-11-11 Mac host could not launch Firefox disposable profiles, and
WebKit rejected raw IndexedDB Blob writes on both this host and Linux CI. New
media writes use exact ArrayBuffer bytes plus MIME; existing Blob records remain
readable. Linux CI carries Firefox proof; see the
[follow-up evidence](../docs/reviews/2026-11-11-storage-closure.md#local-transport-and-browser-follow-up).
