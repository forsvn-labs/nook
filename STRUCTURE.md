# Nook structure

[forsvn-labs/nook](https://github.com/forsvn-labs/nook) is the private
code owner. The live product is a guest canvas with browser-local storage.

## Selected tracked tree

```text
app/src/index.tsx           Bun development HTTP entry
app/src/frontend.tsx        React client entry
app/src/components/         Canvas, typed cards, note editor, and pages
app/src/lib/                Canvas state, ingest, exports, and guest storage
app/convex/                Optional database, ownership, auth, and file storage
app/shared/                Shared product limits and contracts
app/e2e/                   Guest browser fixtures
app/tools/                 Export measurements and application tooling
app/wrangler.jsonc         Static Worker configuration
brand/                     Brand sources
docs/reviews/              Dated review evidence
.github/workflows/         Fixture verification
ops/                       Operations helpers
scripts/                   Repository tooling
```

List tracked paths with `git ls-tree -r --name-only HEAD`.
React routes input through ingest and canvas stores. Guest JSON lives
in localStorage and media blobs in IndexedDB. Portable board import/export
moves those records as files. The optional Convex path supplies ownership,
authentication, synchronization, and signed-in media. Its presence in
source does not mean the production build uses it.

[app/README.md](app/README.md) owns setup and working commands.
[app/convex/schema.ts](app/convex/schema.ts) owns the backend schema.
[app/shared/plans.ts](app/shared/plans.ts) owns shared limits.

## External knowledge

[BRAIN.md](BRAIN.md) locates the dedicated Google Drive project folder.
Drive owns research, design originals, exports, and review captures.
Git owns code, required build assets, fixture source, and code-dependent
documentation. [docs/context/](docs/context/) contains dated imported
sources, not another current plan. [STATUS.md](STATUS.md) owns current state.
