# Anatomy

One Bun and React web app, an optional Convex backend, and brand sources.
Repository: [forsvn-labs/nook](https://github.com/forsvn-labs/nook).

## Tech stack

- **Runtime and UI:** Bun development server, React 19 and TypeScript 5.9, with Tailwind CSS 4, Radix, Tiptap, Zustand and Motion. [Application manifest](app/package.json).
- **Guest data:** IndexedDB stores cards and media; the local recovery journal protects immediate editor changes. The board-pack format carries portable JSON and original media.
- **Optional backend:** Convex provides account data, sync and media storage; Better Auth handles sessions. The source backend and disposable provider tests do not establish live account support. [Backend guide](app/convex/README.md).
- **Delivery and checks:** Cloudflare Workers serve the built static guest app. Bun tests, TypeScript/Oxlint and Playwright verify fixtures; GitHub Actions runs [review checks](.github/workflows/review-checks.yml). [Build and setup](app/README.md).

## At a glance

```text
app/src/index.tsx           Bun development HTTP entry
app/src/frontend.tsx        React client entry
app/src/components/         Canvas, typed cards, note editor, and pages
app/src/lib/                Canvas state, ingest, exports, and guest storage
app/convex/                 Optional database, ownership, auth, and file storage
app/shared/                 Shared product limits and contracts
app/e2e/                    Guest browser fixtures
app/tools/                  Export measurements and application tooling
app/wrangler.jsonc          Static Worker configuration
brand/                      Brand sources
ops/                        Business operations and marketing
scripts/                    Repository tooling
.github/workflows/          Fixture verification
```

List tracked paths with `git ls-tree -r --name-only HEAD`.

## Read before changing

- Read `app/README.md` before application, fixture, or deployment work.
- Read `app/convex/README.md` and `app/convex/schema.ts` before backend changes.
- Read `app/shared/plans.ts` before changing shared product limits.
- Read `brand/BRAND.md` and `brand/DESIGN.md` before visual decisions, as
  required by `app/README.md`.

## Code

| Path | Responsibility |
| --- | --- |
| `app/src/components/` | Canvas, cards, note editor, auth, and pages |
| `app/src/hooks/` | Paste/drop, canvas interaction, dragging, and selection |
| `app/src/lib/ingest/` | Clipboard and file ingest |
| `app/src/lib/canvas-store.ts` | Canvas state |
| `app/src/lib/canvas-geometry.ts` | Card placement, selection bounds, drag, edge pan, and resize math |
| `app/src/lib/guest-store.ts` | Guest actions, migration cleanup, and cross-tab refresh |
| `app/src/lib/guest-database.ts` | Transactional IndexedDB card state and synchronous editor recovery journal |
| `app/tools/run-local-backend.ts`, `app/tools/transport-check.ts` | Disposable real Convex transport runner and assertions; local only |
| `app/fixtures/local-backend/fixture.ts.txt` | Internal token/scheduler probes copied only into the disposable backend |
| `app/fixtures/convex.test.ts` | Disposable Convex handler and Better Auth session fixture |
| `app/src/lib/guest-blobs.ts` | Guest media byte records and legacy Blob reads in IndexedDB |
| `app/src/lib/board-pack.ts` | Portable board import and export |
| `app/convex/` | Optional ownership, authentication, sync, and signed-in media |
| `app/src/__tests__/`, `app/e2e/` | Unit/integration and guest browser fixtures |
| `app/tools/measure-export.ts` | Text export measurements |
| `app/tools/measure-media-import.ts` | Full 50-file import timing and database-open measurements |
| `app/wrangler.jsonc` | Assets-only Worker configuration |

Entry points: `app/src/index.tsx` for Bun development,
`app/src/frontend.tsx` for React. The Bun HTTP server does not run on Cloudflare.
React routes input through ingest and canvas stores. Portable board files
carry guest JSON and media. Backend source does not establish production use.

Commands from `app/` (details in [app/README.md](app/README.md)):

```sh
bun install --frozen-lockfile
bun run dev
bun run check
bun run build
bun run test:e2e
```

Where new work goes:

| To add | Put it in |
| --- | --- |
| Canvas or card UI | `app/src/components/canvas/`, `app/src/components/cards/` |
| Ingest or portable-file behavior | `app/src/lib/ingest/`, `app/src/lib/board-pack.ts` |
| Backend behavior | `app/convex/` |
| Browser regression fixture | `app/e2e/` |
| Marketing artifact | `ops/`, as described in `ops/README.md` |

## Knowledge

| Location | Contents |
| --- | --- |
| drive:HQ/FORSVN/nook, linked in [BRAIN.md](BRAIN.md) | Research, design originals, exports, and review captures; start at `OPEN THIS.md` |
| `brand/` | Brand sources and required assets |
| `docs/context/` | Dated imported sources, not another current plan |
| `docs/reviews/` | Dated code-dependent review evidence and measurements |

New knowledge follows the save rules in [BRAIN.md](BRAIN.md).

## Other documents

- [README.md](README.md): introduction and setup entry.
- [CHANGELOG.md](CHANGELOG.md): verified delivery history.
- [PROGRESS.md](PROGRESS.md): live state, blockers, and next steps.
- [docs/state-machines.md](docs/state-machines.md): scoped guest capture, geometry, and delete/undo lifecycle review.
- `AGENTS.md` and `CLAUDE.md`: agent entrypoints. `app/AGENTS.md` delegates
  to the root rules.
