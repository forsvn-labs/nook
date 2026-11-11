# Card recovery, cloud fixture, and optional support

Baseline: `f1487cdf6b3cc56f69e2e731afb1f0230ceab56b`. [PR #16](https://github.com/forsvn-labs/nook/pull/16),
implementation `ba2c03c`, final head `e607c100c7af50da7fe5694e4b460d5f431533a4`.
Merged and released on 2026-11-11. See [Release](#release) for live evidence.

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

## Release

Released 2026-11-11, checked between 08:00 and 08:03 UTC. This section is the
release receipt and repeat procedure. It records public guest behavior, not
production authentication or backend proof.

- PR #16 head: `e607c100c7af50da7fe5694e4b460d5f431533a4`.
- `guest-regressions`: SUCCESS at 07:57:59 UTC. CodeRabbit: NEUTRAL (quota).
  Optional `Workers Builds: nook`: FAILURE. No paid review or admin override.
- The connector merge returned 404. The already-authorized CLI merged with
  `gh pr merge 16 --merge --match-head-commit e607c100c7af50da7fe5694e4b460d5f431533a4`.
  Merge: `34ff748fa992ea1ed3346a8bb1375eab1c3d9b08`, 07:59:36 UTC.
- Built merged main with `bun run build` from `app/`. Output explicitly said
  `Convex: unset — guest pasteboard only`. `bunx wrangler deploy` succeeded.
- Worker: `f6aba290-64f5-4e43-9d85-bc61b14bbe1e`.
  `bunx wrangler deployments list` confirmed **100%** traffic, deployment time
  `2026-11-11T08:00:05.437Z`. No bindings, backend deployment, data deletion,
  paid feature, domain change, or denied build/log request was used.

### Live output

Used two T3 preview tabs in the **incognito** profile. No real browser data or
physical device was used. Both test tabs were closed after verification.

| Check | Observed result |
| --- | --- |
| `nook.forsvn.com` static assets | 55 non-HTML files: SHA-256 matches, zero failures |
| `nook.levinhhungg.workers.dev` static assets | 55 non-HTML files: SHA-256 matches, zero failures |
| Both hosts: `/`, `/home`, `/privacy`, `/terms`, `/support`, `/login`, `/board/release-smoke` | All 200 and release entry `/chunk-h09b1aym.js`; SPA delivery only, not login proof |
| Legacy upgrade | Synthetic `Release legacy preserved` copied into IndexedDB; original JSON retained unchanged |
| Two tabs | Paste `Release tab A` and `Release tab B` in separate tabs; both display all three cards, including after reload |
| Immediate editor reload | Native input event followed by `location.reload()` in the same evaluation; one journal key existed before reload; title `Release immediate reload recovered` appeared after reload and in the other tab |
| Media import/reload | Synthetic one-pixel PNG board added a fourth card; image loaded after reload |
| Export | Actual download completed (1,360 bytes); all four titles and exact PNG base64 bytes retained |
| Support, both hosts | `/home` shows `Support is optional.` and `https://github.com/sponsors/hungv47` with `rel="noopener noreferrer"` |

The support destination was inspected, not used to make a payment. The custom
domain logs a CSP refusal for Cloudflare's injected analytics script. No policy
was relaxed; this did not prevent the tested product flows. HTML includes host
injection, so exact-byte claims cover the 55 static files only.

### Repeat the live checks

For the local regression artifact, use the commands above; their recorded output
is 254 tests and 75 browser cases passed, with 9 skips. This release reused that
exact-head CI evidence and did not claim a second full suite run.

For deployment truth, run `bunx wrangler deployments list` from `app/`. To repeat
the live browser check, use `preview_status`, then `preview_open` with
`profileId: "incognito"` and `reuseExistingTab: false`. Open a second tab in the
same isolated profile. Never run the fixture in an existing personal profile.

1. In the fresh profile, seed one synthetic legacy card under `nook_guest_notes`
   before the first new-build canvas load. Reload and retain that original JSON
   for comparison. Do not delete any storage to prepare the test.
2. Paste different synthetic strings in each tab. Check both titles in each
   canvas, reload, and check again. This is a live smoke check; the repeated
   barrier-race and renderer-crash proof remains in the local browser suite.
3. Open the legacy card. Run the following through `preview_evaluate`, then read
   the card after navigation. Expected output: one pending journal and the new
   title after reload. The legacy title must remain unchanged.

   ```js
   const input = document.querySelector('input[aria-label="Note title"]');
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
     .call(input, 'Release immediate reload recovered');
   input.dispatchEvent(new Event('input', { bubbles: true }));
   const journalCountBeforeReload = Object.keys(localStorage)
     .filter(key => key.startsWith('nook_guest_edit_')).length;
   location.reload();
   ({ journalCountBeforeReload });
   ```

4. Import the one-pixel PNG board shape in `app/e2e/guest.e2e.ts`, using a unique
   synthetic ID. Reload, download the board, and compare titles and original
   image bytes. The observed export contained the recovered title, both tab
   titles, and `Release image`; `mediaMatches: true`.
5. On each host, compare SHA-256 of each built `dist/` file except `index.html`
   and `_headers` with same-origin `fetch(path, {cache: 'reload'})` through
   `preview_evaluate`. All 55 must match. Fetch the seven routes above and check
   their script entry against local `dist/index.html`. Inspect the `/home`
   support link and optional-support text. Close only the test tabs.

### Recovery and evidence limits

Keep legacy JSON, IndexedDB card/media data, and pending editor journals. Never
clear site data as a repair. Old tabs need export before reload; rollback to an
old build cannot read the new database. Restore this build or export through it
first. No real data migration repair or cleanup was performed.

Real provider login, real backend concurrency/scheduler/transport retries,
OS/power failure, browser eviction, cross-space/group/viewport atomicity, old-tab
edit merging, Safari/Firefox, native assistive tools, and physical devices remain
unverified. The local Convex fixture proves handlers with synthetic sessions only.

The implementation branch `fix/durable-guest-fixture-support` was removed locally
and remotely only after its exact head was confirmed as an ancestor of merged
main. Unrelated branches were preserved. Release records use a separate docs PR;
remove that branch only after confirming integration and no unique work.
