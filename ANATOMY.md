# Anatomy

A Bun and React single-page app, served as static files by a Cloudflare Worker. An optional Convex backend exists in source but is not live.

## Stack

- App: Bun 1.3, React 19, TypeScript 5, Tailwind CSS 4, Radix 1, Tiptap 3, Zustand 5. Manifest: `app/package.json`.
- Guest data: IndexedDB holds cards and media bytes. A synchronous journal recovers the latest editor input after a reload.
- Optional backend: Convex 1 for accounts, sync, and media; Better Auth 1 for magic-link and Google sessions; Resend for email. See `app/convex/README.md`.
- Hosting: Cloudflare Workers Static Assets, Worker `nook`, assets-only (`app/wrangler.jsonc`). The Vercel project stays as a rollback.
- Checks: Bun, `tsc`, Oxlint, [Tear properties and canvas model](docs/themes.md#verify-from-app), and Playwright in Chromium, Firefox, and WebKit.
- Local CI: `bun run ci` from `app/` runs every GitHub review check on this Mac in about 2.5 min. Firefox runs in the Linux Playwright image through Docker, because Playwright's Firefox does not start on recent macOS. Use it while GitHub Actions minutes are exhausted, and paste its table into the PR.

## Map

- `app/src/components/`: canvas, typed cards, note editor, auth, and pages.
- `app/src/themes/`: [board themes](docs/themes.md), registry, local preferences and derived preview types. PDF.js loads on demand for PDF thumbnails.
- `app/src/lib/ingest/`: the clipboard and file contract (MIME maps, size caps, drafts).
- `app/src/lib/guest-*.ts`: guest storage, cross-tab refresh, and media bytes.
- `app/src/lib/board-pack.ts`: `.nook.json` import and export.
- `app/shared/plans.ts`: board and card limits, shared by app and backend.
- `app/convex/`: optional backend. Read `schema.ts` and its README first.
- `app/e2e/`, `app/src/__tests__/`, `app/fixtures/`: browser, unit, and backend fixtures.
- `app/tools/`: startup, export, and import measurements; the disposable backend runner.
- `ops/`: marketing and operations work.
- `docs/reviews/`: dated release evidence and measurements.
- `docs/state-machines.md`: capture, geometry, and delete/undo lifecycles.

## How it connects

```mermaid
flowchart LR
  Input["Paste or drop"] --> Ingest["Typed card<br>src/lib/ingest/"]
  Ingest --> Store["Board state<br>src/lib/guest-store.ts"]
  Store --> IDB[("IndexedDB: cards, media bytes<br>src/lib/guest-database.ts")]
  Store --> Pack["Board download<br>src/lib/board-pack.ts"]
  Store -. "BUN_PUBLIC_CONVEX_URL set" .-> Convex[("Convex + Better Auth<br>app/convex/")]
```

Guest writes go to IndexedDB in one transaction and refresh other tabs. Production builds
leave `BUN_PUBLIC_CONVEX_URL` unset, so the Convex path is off.

## Run

From `app/`:

- Install: `bun install --frozen-lockfile`
- Dev: `bun run dev:app` (guest canvas, port 3002, no credentials). `bun run dev` uses portless at `https://nook-web.localhost`.
- Test: `bun run verify`, then `bun run build`, `bun run test:model` and `bun run test:e2e`.
- Backend test: `bun tools/run-local-backend.ts` starts a disposable Convex backend. Local only.
- Ship: a merge to `main` deploys through Cloudflare Workers Builds (root `/app`, `bun run build`, `npx wrangler deploy`). Other branches upload preview versions. Manual fallback: `bun run build`, then `bunx wrangler deploy`. Check both hosts after a release.

## Sources

- Drive folder [HQ/FORSVN/nook](https://drive.google.com/drive/folders/1KEGgHtHbaWc852PsJwTwkUkuRhUfSgf4): empty since the 2026-12-02 cleanup; the key stays for new originals. Access: Hung's personal Google account.
- Doop canvas [Nook](https://doop.design/c/qIBxSW5sOx) (Executor `executor-forsvn`, app `doop-design`): brand and marketing designs. Tokens and judgment live in [DESIGN.md](DESIGN.md) and [TASTE.md](TASTE.md).
- Hosts: [nook.forsvn.com](https://nook.forsvn.com) and [nook.levinhhungg.workers.dev](https://nook.levinhhungg.workers.dev). Access: the Cloudflare account that owns Worker `nook`.
- Cloudflare API token: vault credential. It allows deploy and DNS read only.
- Drive path lookup: `python3 drive_projects.py forsvn/nook` in the private `hungv47/tools` repo.

## Gotchas

- The vault Cloudflare token cannot change routes or domains. Use the Cloudflare dashboard.
- Workers Builds settings live in the dashboard (Worker `nook` → Settings → Builds). The vault token cannot read or change them.
- `app/src/index.tsx` (Bun server) runs only in development. It never runs on Cloudflare.
- Passing tests or a merged commit is not a release. Confirm both live hosts.
- Fetch-guard tests use literal hosts. They do not prove DNS-rebinding or egress safety. Review this before a live backend.
- Local Playwright uses installed Google Chrome. CI installs Chromium, Firefox, and WebKit first.
