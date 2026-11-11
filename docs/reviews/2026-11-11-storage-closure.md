# Card recovery, cloud fixture, and optional support

Baseline: `f1487cdf6b3cc56f69e2e731afb1f0230ceab56b`. [PR #16](https://github.com/forsvn-labs/nook/pull/16),
implementation `ba2c03c`. Local gates passed; merge and release remain; this record does not claim a live deployment.

The main implementation record is [state-machines.md](../state-machines.md).
It describes the storage contract, regressions, and rollback. This file records
repeat commands and their limits. Use it to reproduce the checks before release.

## Changes

- Card metadata uses one IndexedDB read/check/write transaction. Independent tabs
  cannot replace unrelated cards or both consume the final card slot.
- Editor input writes a unique synchronous journal before awaiting its database
  save. Replay commits the edit and writer watermark together. Interrupted
  cleanup does not replay an old edit over a newer one.
- Existing legacy JSON is read once and retained untouched. Old tabs cannot
  overwrite the new database. Their later edits remain in the old board and
  require export before reload; this is not a bidirectional legacy merge.
- Guest media capture commits original bytes before card metadata. Imports
  recheck cancellation and capacity inside the metadata transaction. There is
  no atomic transaction across the media database, groups, and card database.
- Guest migration removes only unchanged cards from its successful snapshot.
  It retains blobs and cards changed while upload was running.
- The disposable Convex fixture runs real handlers and Better Auth component
  queries against synthetic users/sessions. It closes handler-level auth,
  ownership, migration, storage, and retry coverage without an account or service.
- Backend fixes refuse over-limit/invalid migration instead of truncating it,
  refuse claims of deleted files, and retain media referenced by another board.
  Missing original guest media stops migration.
- `/home` has a small optional GitHub Sponsors link. On 2026-11-11, the existing
  authorized GitHub CLI identified `hungv47`; GitHub GraphQL returned that user's
  `hasSponsorsListing: true`. The destination matches MetaPrev's existing
  `site/data/support.json`: `https://github.com/sponsors/hungv47`.
  Nook remains free. No payment, tracking, account, offer, or revenue result is claimed.

## Evidence and repeat commands

From `app/`:

```sh
bun install --frozen-lockfile
bun run check
bun test fixtures/convex.test.ts
bun run build
NOOK_TEST_OUTPUT=test-results/closure-final2 NOOK_TEST_REPORT=test-results/closure-final2.json bun run test:e2e
bunx wrangler deploy --dry-run
```

- Red: `/tmp/nook-durability-red.log`: four old-store failures (immediate reload,
  stale memory, quota acknowledgment, and corrupt JSON overwrite).
- Red: `/tmp/nook-convex-red.log`: real handler failures for silent truncation,
  deleted-media claims, and shared-media deletion.
- Red: `/tmp/nook-migration-red.log`: missing original media did not stop migration.
- The first attempted Web Locks/localStorage design failed the independent-tab
  browser race. It was replaced, not shipped. The test uses separate Chromium
  pages and a barrier, not the unit lock model. No lock-model shim remains.
- `bun run check`: 254 tests passed, zero failed; typecheck and lint passed.
  Output: `/tmp/nook-closure-check.log`.
- Guest production build passed, with Convex unset. Output:
  `/tmp/nook-closure-build.log`. Manual deployment dry run passed without bindings:
  `/tmp/nook-closure-deploy-dry.log`. No build-metadata endpoint was accessed.
- Targeted browser run passed independent-tab races, renderer crash recovery,
  quota/retry, immediate editor reload, and color persistence. Output:
  `/tmp/nook-targeted2.log`. Full suite: 75 passed, 9 device-specific skips, zero failed; output
  `/tmp/nook-closure-final2-e2e.log` and `app/test-results/closure-final2.json`.
- Cap captures use only the isolated Nook browser window:
  `/tmp/nook-support-before.png`, `/tmp/nook-support-after.png`. Attach to the PR;
  they are not committed assets. Isolated agent-browser checks `/home` and the
  support link; no real user browser or payment action is used.

## Rollout and limits

Manual Worker deployment is the existing authorized route. The optional Workers
Builds denial is not retried. Do not enable Convex or provider login as part of
this release. No schema deployment, data repair, destructive migration, account
creation, spend, upgrade, or permission change is included.

Keep `nook_guest_notes`, `nook_guest_edit_*`, `nook-guest-state`, and the existing
media database. For rollback, restore this build or export through it first;
old builds cannot read new card storage. Do not clear browser storage. Interrupted
media staging can leave unused bytes; no automatic destructive cleanup runs.

Remaining evidence gaps: real auth-provider login, real Convex concurrency and
transport retries, physical devices, Safari/Firefox, native assistive tools,
browser eviction, OS/power failure, and simultaneous edits to groups/viewport.
The fixture is an in-process Convex model, not a local production backend. It
cannot prove real backend transaction scheduling or DNS/egress protection.
Same-field card edits use commit order; Nook is not a collaborative editor.
No physical-device evidence is claimed. No physical device was written.

## CI test isolation follow-up

CI ran the theme suite before durability tests and exposed an incomplete global
Storage mock. The explicit theme-then-durability run reproduced all three CI
failures. The mock now implements the Storage contract and restores the original
global after the suite. The same ordered run and full check pass.
Rerun from `app/`: `bun test --preload ./tools/preload-dom.mjs ./src/__tests__/theme.test.ts ./src/__tests__/guest-durability.test.ts`.
Red/green logs: `/tmp/nook-ci-mock-before.log`, `/tmp/nook-ci-mock-after.log`;
full gate: `/tmp/nook-ci-check-after.log`. No application code changed.
