# Anatomy

One Bun and React web app, an optional Convex backend, and brand sources.
Repository: [forsvn-labs/nook](https://github.com/forsvn-labs/nook).

## Tech stack

- **Runtime and UI:** Bun development server, React 19 and TypeScript 5.9, with Tailwind CSS 4, Radix, Tiptap, Zustand and Motion. [Application manifest](app/package.json).
- **Guest data:** IndexedDB stores cards and media; the local recovery journal protects immediate editor changes. The board-pack format carries portable JSON and original media.
- **Optional backend:** Convex provides account data, sync and media storage; Better Auth handles sessions. The source backend and disposable provider tests do not establish live account support. [Backend guide](app/convex/README.md).
- **Delivery and checks:** Cloudflare Workers serve the built static guest app. Bun tests, TypeScript/Oxlint and Playwright verify fixtures; GitHub Actions runs [review checks](.github/workflows/review-checks.yml). [Build and setup](app/README.md).

### Build and release evidence

- Guest mode is recorded live and keeps its own data in browser IndexedDB. Convex tests run against disposable infrastructure; the account synchronization and real email/OAuth delivery are not verified live. [PROGRESS.md](PROGRESS.md) records those boundaries.
- Run `bun install --frozen-lockfile` and check/build/test from `app/`. The [review workflow](.github/workflows/review-checks.yml) is distinct from the still-unverified automatic publication path. [Worker settings](app/wrangler.jsonc) · [Optional backend guide](app/convex/README.md).

### Direct dependencies

Declared specs are manifest constraints, not installed versions. Locked versions come from the cited checked-in lockfile, not a live deployed host. “Not verified” means no single corresponding resolution could be established from that source. Transitive dependencies remain in the lockfiles.

#### Web app and optional account backend

Evidence: [app/package.json](app/package.json) and [app/bun.lock](app/bun.lock).

| Direct dependency | Declared spec | Locked version | Role |
| --- | --- | --- | --- |
| `@convex-dev/better-auth` | `^0.11.2` | `0.11.2` | Runtime · Convex session adapter |
| `@radix-ui/react-context-menu` | `^2.3.7` | `2.3.7` | Runtime · accessible UI primitive |
| `@radix-ui/react-dialog` | `^1.1.23` | `1.1.23` | Runtime · accessible UI primitive |
| `@radix-ui/react-dropdown-menu` | `^2.1.16` | `2.1.16` | Runtime · accessible UI primitive |
| `@radix-ui/react-menubar` | `^1.1.24` | `1.1.24` | Runtime · accessible UI primitive |
| `@radix-ui/react-popover` | `^1.1.23` | `1.1.23` | Runtime · accessible UI primitive |
| `@radix-ui/react-scroll-area` | `^1.2.18` | `1.2.18` | Runtime · accessible UI primitive |
| `@radix-ui/react-separator` | `^1.1.15` | `1.1.15` | Runtime · accessible UI primitive |
| `@radix-ui/react-slot` | `^1.1.2` | `1.2.4` | Runtime · accessible UI primitive |
| `@radix-ui/react-tabs` | `^1.1.21` | `1.1.21` | Runtime · accessible UI primitive |
| `@radix-ui/react-tooltip` | `^1.2.16` | `1.2.16` | Runtime · accessible UI primitive |
| `@tabler/icons-react` | `^3.26.0` | `3.40.0` | Runtime · UI icons |
| `@tiptap/extension-placeholder` | `^3.20.4` | `3.20.4` | Runtime · rich-text editing extension/runtime |
| `@tiptap/extension-task-item` | `^3.21.0` | `3.21.0` | Runtime · rich-text editing extension/runtime |
| `@tiptap/extension-task-list` | `^3.21.0` | `3.21.0` | Runtime · rich-text editing extension/runtime |
| `@tiptap/extension-typography` | `^3.20.4` | `3.20.4` | Runtime · rich-text editing extension/runtime |
| `@tiptap/pm` | `^3.20.4` | `3.20.4` | Runtime · rich-text editing extension/runtime |
| `@tiptap/react` | `^3.20.4` | `3.20.4` | Runtime · rich-text editing extension/runtime |
| `@tiptap/starter-kit` | `^3.20.4` | `3.20.4` | Runtime · rich-text editing extension/runtime |
| `better-auth` | `^1.5.0` | `1.5.5` | Runtime · optional account session and authentication |
| `bun-plugin-tailwind` | `^0.1.2` | `0.1.2` | Runtime · Bun Tailwind compilation |
| `class-variance-authority` | `^0.7.1` | `0.7.1` | Runtime · component style variants |
| `clsx` | `^2.1.1` | `2.1.1` | Runtime · conditional CSS class construction |
| `cmdk` | `^1.1.1` | `1.1.1` | Runtime · command palette interactions |
| `convex` | `^1.33.1` | `1.33.1` | Runtime · optional hosted persistence, sync and server functions |
| `motion` | `^13.2.0` | `13.2.0` | Runtime · UI animation |
| `react` | `^19` | `19.2.4` | Runtime · component UI runtime |
| `react-dom` | `^19` | `19.2.4` | Runtime · React DOM rendering and hydration |
| `sonner` | `^2.0.8` | `2.0.8` | Runtime · toast feedback |
| `tailwind-merge` | `^3.4.0` | `3.5.0` | Runtime · CSS utilities or class composition |
| `tailwindcss` | `^4.2.2` | `4.2.2` | Runtime · CSS utilities or class composition |
| `tw-animate-css` | `^1.4.0` | `1.4.0` | Runtime · animation utility classes |
| `zustand` | `^5.0.12` | `5.0.12` | Runtime · client state stores |
| `@axe-core/playwright` | `4.11.1` | `4.11.1` | Development · real browser automation and regressions |
| `@oxlint/plugins` | `1.81.0` | `1.81.0` | Development · lint rule integration |
| `@playwright/test` | `1.64.0` | `1.64.0` | Development · real browser automation and regressions |
| `@types/bun` | `^1.3.11` | `1.3.11` | Development · development type declarations |
| `@types/react` | `^19` | `19.2.14` | Development · development type declarations |
| `@types/react-dom` | `^19` | `19.2.3` | Development · development type declarations |
| `convex-test` | `0.0.38` | `0.0.38` | Development · disposable Convex tests |
| `fake-indexeddb` | `^6.2.8` | `6.2.8` | Development · browser storage emulation in tests |
| `happy-dom` | `^20.14.3` | `20.14.3` | Development · browser-like test DOM |
| `oxlint` | `1.81.0` | `1.81.0` | Development · source linting |
| `typescript` | `5.9.3` | `5.9.3` | Development · type checking and TypeScript tooling |

## At a glance

The root [favicon.png](favicon.png) is the repository icon; it is not an app entry point.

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
| `app/tools/measure-startup.mjs` | Cold guest-board startup and first-paste timing under simulated mobile conditions |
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
