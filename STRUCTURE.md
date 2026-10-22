# nook structure

This Git root owns the files tracked in [forsvn-labs/nook](https://github.com/forsvn-labs/nook). The repository is private.

VISION.md records purpose. ROADMAP.md owns priorities, active work, blockers, and the live handoff. CHANGELOG.md records verified delivery. STRUCTURE.md maps ownership and working commands. BRAIN.md locates external materials.

## Architecture and ownership

app/src/ owns the React canvas and Bun entry. ingest/, card-export.ts, canvas-store.ts, group-store.ts, and board-pack.ts own ingest, export, viewport, spaces, and portable boards. app/convex/ contains the optional backend. The recorded production build is a guest-only Worker with browser-local storage.

## Source map

| Path | Purpose |
|---|---|
| `app/` | Application source |
| `brand/` | Brand / design-system |
| `CHANGELOG.md` | What has shipped |
| `ops/` | Ops scripts and local runtime |
| `ROADMAP.md` | What will ship |
| `scripts/` | Tooling |
| `VISION.md` | Why this exists |

## Working commands

- From `app`, run `bun install` before package work. Available commands: `bun run dev`, `bun run build`, `bun run typecheck`, `bun run lint`, `bun run check`, `bun run test:e2e`.
- `app/e2e/` holds guest browser regression flows; `app/tools/measure-export.ts` measures export against local production builds. `.github/workflows/review-checks.yml` runs fixture checks with no deployment steps.

Use [app/README.md](app/README.md) for setup details and project-specific validation. This record migration does not re-run application release or deployment gates.

## Record history

Useful current work moved to ROADMAP.md where this is a product. Location and repository facts moved here. Earlier exact records remain in Git history:

- [PROGRESS.md at 5fbf879](https://github.com/forsvn-labs/nook/blob/5fbf879052f1dd10ed63ec06cced401102277249/PROGRESS.md)
- [INDEX.md at 5fbf879](https://github.com/forsvn-labs/nook/blob/5fbf879052f1dd10ed63ec06cced401102277249/INDEX.md)

## External materials and recall

Use BRAIN.md for original media, sendables, and verification evidence. Keep deployable assets needed by a build in Git with their source and license. Mem0 is optional recall through the correct Executor v2 account. Store a scope, project key, source pointer, and truth date; open the current source before using a recalled claim. Do not upload credentials, private identity, medical, finance, or employer-confidential source bodies.
## Dated project discussion

[docs/context/](docs/context/) preserves the imported source notes and their original truth dates. Use ROADMAP.md for current operations. Recheck source claims before using them as present facts.
