# Anatomy

A Bun and React single-page app, served as static files by a Cloudflare Worker. An optional Convex backend exists in source but is not live.

## Stack

- App: Bun 1.3, React 19, TypeScript, Tailwind CSS 4, Radix, Tiptap 3, Zustand. Manifest: `app/package.json`.
- Guest data: IndexedDB holds cards and media bytes. A synchronous journal recovers the latest editor input after a reload.
- Optional backend: Convex for accounts, sync, and media; Better Auth for magic-link and Google sessions; Resend for email. See `app/convex/README.md`.
- Hosting: Cloudflare Workers Static Assets, Worker `nook`, assets-only (`app/wrangler.jsonc`). The Vercel project stays as a rollback.
- Checks: Bun tests, `tsc`, Oxlint, and Playwright in Chromium, Firefox, and WebKit. CI: `.github/workflows/review-checks.yml`.

## Map

- `app/src/components/`: canvas, typed cards, note editor, auth, and pages.
- `app/src/lib/ingest/`: the clipboard and file contract (MIME maps, size caps, drafts).
- `app/src/lib/guest-*.ts`: guest storage, cross-tab refresh, and media bytes.
- `app/src/lib/board-pack.ts`: `.nook.json` import and export.
- `app/shared/plans.ts`: board and card limits, shared by app and backend.
- `app/convex/`: optional backend. Read `schema.ts` and its README first.
- `app/e2e/`, `app/src/__tests__/`, `app/fixtures/`: browser, unit, and backend fixtures.
- `app/tools/`: startup, export, and import measurements; the disposable backend runner.
- `brand/`: brand sources. Read `brand/BRAND.md` and `brand/DESIGN.md` before visual work.
- `ops/`: marketing and operations work.
- `docs/reviews/`: dated release evidence and measurements.
- `docs/state-machines.md`: capture, geometry, and delete/undo lifecycles.

## How it connects

1. Paste or drop goes through `lib/ingest` and becomes a typed card.
2. Guest actions write cards to IndexedDB in one transaction and refresh other tabs.
3. Board download packs card JSON and original media into one portable file.
4. With `BUN_PUBLIC_CONVEX_URL` set at build time, the app uses Convex and Better Auth instead. Production builds leave it unset.

## Run

From `app/`:

- Install: `bun install --frozen-lockfile`
- Dev: `bun run dev:app` (guest canvas, port 3002, no credentials). `bun run dev` uses portless at `https://nook-web.localhost`.
- Test: `bun run check`, then `bun run build` and `bun run test:e2e`.
- Backend test: `bun tools/run-local-backend.ts` starts a disposable Convex backend. Local only.
- Ship: `bun run build`, then `bunx wrangler deploy`. Releases are manual. Check both hosts after a release.

## Sources

- Drive folder [HQ/FORSVN/nook](https://drive.google.com/drive/folders/1KEGgHtHbaWc852PsJwTwkUkuRhUfSgf4): research, design originals, exports, and review captures. Start at `OPEN THIS.md`. Access: Hung's personal Google account.
- Hosts: [nook.forsvn.com](https://nook.forsvn.com) and [nook.levinhhungg.workers.dev](https://nook.levinhhungg.workers.dev). Access: the Cloudflare account that owns Worker `nook`.
- Cloudflare API token: vault credential. It allows deploy and DNS read only.
- Drive path lookup: `python3 drive_projects.py forsvn/nook` in the private `hungv47/tools` repo.

## Gotchas

- The vault Cloudflare token cannot change routes or domains. Use the Cloudflare dashboard.
- The optional Workers Builds integration fails. A manual release does not fix it. Do not retry the denied build-metadata API.
- `app/src/index.tsx` (Bun server) runs only in development. It never runs on Cloudflare.
- Passing tests or a merged commit is not a release. Confirm both live hosts.
- Fetch-guard tests use literal hosts. They do not prove DNS-rebinding or egress safety. Review this before a live backend.
- Local Playwright uses installed Google Chrome. CI installs Chromium, Firefox, and WebKit first.
