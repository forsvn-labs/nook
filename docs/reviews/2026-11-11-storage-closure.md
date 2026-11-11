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

## Local transport and browser follow-up

Baseline `d2f961a`, 2026-11-11. Verification-only changes; production behavior and
Worker `f6aba290-64f5-4e43-9d85-bc61b14bbe1e` remain unchanged. Earlier coverage
limits above describe the release check at that time; this section narrows them.

### Real local backend

The installed Convex CLI supports `CONVEX_AGENT_MODE=anonymous` and `--local`.
It downloaded its official backend and ran a fresh SQLite-backed Convex process
on loopback ports 3230/3231. No cloud project or live backend was created.
Executor had no Convex tool; installed CLI capabilities supplied this route.

From `app/`, repeat with:

```sh
bun tools/run-local-backend.ts
```

The runner owns its temporary copy/database and removes it on exit. It rejects
occupied ports. Test-only internal functions stay in a `.ts.txt` fixture outside
`convex/`; neither tokens nor fixture functions ship with the guest build.
`transport-check.ts` uses real HTTP clients and an HTTP proxy that returns 503
only after the backend response has committed. The assertions cover these failure
modes: missing identity; foreign owner; racing independent fields; competing last
slots; over-limit migration rollback; lost response and duplicate delivery;
transaction rollback before scheduling; scheduler execution; foreign file claim;
shared-media deletion; revoked session with an already-issued JWT.

Observed output (`app/test-results/local-transport.log`):

```text
PASS fresh anonymous local backend (no cloud project)
PASS real magic-link HTTP, cookie session, JWT issued (local token fixture; no email delivery)
PASS real JWT auth + ownership isolation over HTTP
PASS concurrent independent HTTP writes preserve fields and enforce 50-card limit
PASS migration rollback and lost-after-commit HTTP response retry: exactly one board/card
PASS real scheduler: failed transaction creates no job; committed job runs
PASS real upload/claim owner isolation and shared media reference deletion
PASS revoked real auth session rejects an already-issued JWT
```

The real `/api/auth/sign-in/magic-link`, verification, session, token, and sign-out
routes run unchanged. A local internal query retrieves the verification token in
place of email delivery. This is stronger than synthetic session rows but does
not prove ownership of an external mailbox or a Google identity. Scheduler probes
verify the real backend primitive; Nook currently has no scheduled application
jobs. This does not establish production egress/DNS controls or cross-device sync.

### Isolated browser engines

Official Playwright Firefox 157 (build 1555) and WebKit 27.2 (build 2370) were
installed for the existing Playwright 1.64 test suite. No real browser profile was
used. The CLI's engine installer automatically removed stale cached engine
versions; no user profile or data was deleted.

```sh
bunx playwright install firefox webkit
NOOK_TEST_REPORT=test-results/engine-closure.json NOOK_TEST_OUTPUT=test-results/engine-closure bun run test:e2e --project=firefox --project=webkit
```

On macOS 27.2 (26B123):

- Firefox exited before test execution: `Could not find profile folder.` The same
  failure occurred with the default temporary directory, `/tmp`, and an explicit
  empty repository-local profile. No application result is claimed.
- WebKit passed nine focused storage cases: 50 two-page barrier races and the
  final-slot race; group/viewport isolation; create/edit/reload/export; quota
  refusal and retry; immediate editor reload; capacity during slow import;
  overlapping import refusal; leaving during import; missing-media export refusal.
- WebKit media import and rollback-retry did not complete. A separate raw
  `indexedDB.open` / `objectStore.put(new Blob(['test']))` probe on loopback, without
  Nook storage code, failed with `UnknownError: Error preparing Blob/File data to
  be stored in object store`. This host cannot establish WebKit Blob durability.
  This initial host-only conclusion was superseded by the Linux CI evidence below.
- The existing local Docker context is a local Unix socket but its daemon is not
  running. No remote Docker endpoint was used. Linux CI now installs all three
  engines and runs the targeted Firefox/WebKit cases; that result is pending.

Repeat the nine passing WebKit cases:

```sh
NOOK_TEST_REPORT=test-results/webkit-storage.json NOOK_TEST_OUTPUT=test-results/webkit-storage bun run test:e2e --project=webkit e2e/durability.e2e.ts e2e/guest.e2e.ts --grep 'barrier|snapshots|create, edit|quota|reloading an open|overlapping|slow import|missing original'
```

Only Chromium uses CDP renderer termination. WebKit/Firefox close the tab and
check committed data; that is not a renderer-crash claim. Physical Safari, native
assistive tools, eviction, and OS/power loss remain outside this evidence.
Physical reader testing is explicitly deferred; no device copies were made.

### Group and viewport boundary

Two pages release writes together. Both cards survive. Groups retain one coherent
last-writer snapshot, viewport retains one coherent tuple, and changing boards
loads that board's own state. Competing space creation does not merge and one
space snapshot is replaced. This is the existing documented limit, not a violation
of a promised collaboration invariant. No new production fix is warranted by
this test. The same new case passes desktop Chrome and Pixel emulation.

### Gates and handoff

`bun run check`: typecheck/lint and 254 tests pass (542 assertions).
`bun run build`: passes. At that baseline, source changes were fixtures, test
configuration, and records only; no manual release was needed. The later media
compatibility fix below changes production code and needs a release. No verified release tests were repeated
without a changed path. The parent must finish the new PR's required Linux CI,
merge without overrides when green, then remove this worker's branch after
confirming integration. This child does not watch or poll CI.

Remaining external dependencies: authorized email/OAuth provider and deployment
configuration for real identity and cross-device sync; the authorized Workers
Builds owner for the recorded 403/12004 denial. The denial was not retried.
The initial engine-host conclusion is superseded by the Linux CI follow-up below.
No paid plan or live backend is needed. Free core, privacy, support, and permissions are unchanged.


### Linux CI media compatibility correction (PR #18)

Baseline: `266c13d5b4d573ae4d97aa7982b6d6abd55dd591`. Linux run
[42987803381](https://github.com/forsvn-labs/nook/actions/runs/42987803381)
passed types, lint, 254 unit tests, and build; browser result was 96 pass,
9 skip, 3 fail. Its `nook-guest-regression-results` artifact contains traces and
error contexts for the three failures. The same two WebKit cases failed locally
before this fix: media import/reload/export had no image; rollback/retry had zero
cards instead of two. WebKit media compatibility is a product issue, not merely
an unverified Mac host limitation.

The Firefox trace records `opened 50 cards`, not the expected 49, and no
`Concurrent card`. The toast assertion started about 0.83 seconds after the
synthetic paste. This is not evidence of an expired correct toast. The test never
established the competing card. Its 400 ms delay is replaced by a file-read
barrier. While blocked, the test creates a card through the normal editor and
exports it. Only then does it release import. The final assertions require
50 cards, the 49/1 result, and the same concurrent card ID with identical complete
exported data. No application capacity guard changed. This proves identity more
strictly than the old title-only check and does not rely on synthetic clipboard
behavior or a timer.

During repeat checks, adding a rename to this setup exposed a separate observation:
2/50 exports returned `New note` instead of the edited title; a second repeat
waiting for the title on the canvas still saw this in 6/50 runs. This observation
is retained as a candidate in the state document, not silently classified as a
resolved save bug. The final capacity regression creates but does not rename the
concurrent card, keeping its scope on import/capacity and proving the full record
survives. Parent follow-up must isolate rapid rename/export ordering; its cause
and durable outcome have not been proved here.

Failure modes and checks:

- Blob structured-clone refusal: new writes use tagged ArrayBuffer records and
  preserve every byte and MIME. A unit fixture rejects raw Blob puts; it failed
  before the fix and passes afterward, including all 256 byte values and empty
  bytes/MIME.
- Legacy records: read original Blob values alongside new records, without a
  migration, deletion, or rewrite. Unit compatibility and the existing Chrome
  legacy MIME browser regression cover this boundary.
- Preparation failure: a rejected Blob read happens before any write transaction;
  old bytes survive and retry works. The new test failed before the fix.
- Quota, synchronous write failure, and transaction abort: the existing tests
  still require all-or-nothing batch writes, rejection, closed handles, and retry.
  WebKit's browser retry still requires two cards after reload and exact exported
  PNG bytes. No assertion or timeout was weakened.
- Memory and lifetime: sequential byte reads retain one exact buffer per selected
  input, without base64 expansion or a persistent success cache. Existing import
  limits (128 MB file, 50 cards, per-media caps) remain. One transaction writes
  the prepared batch; there is no asynchronous read inside that transaction.
  IndexedDB cloning and reconstructed Blobs can add transient copies; this is
  bounded by the accepted batch, not a constant-memory streaming claim.

Repeat from `app/`:

```sh
bun test --preload ./tools/preload-dom.mjs src/__tests__/media-storage.test.ts
bun run check
bun run build
NOOK_TEST_REPORT=/tmp/nook-pr18-green.json NOOK_TEST_OUTPUT=/tmp/nook-pr18-green bun run test:e2e --project=desktop --project=mobile --project=webkit
```

Before-fix output: both WebKit regressions failed; new storage tests had 7 pass
and 2 fail. After-fix unit output: 9 media tests pass; full check has 257 pass,
0 fail, 553 assertions; typecheck, lint, and build pass. Local browser output: 88 passed, 9 existing skips (desktop Chrome, Pixel
emulation, and all 11 targeted WebKit cases). Both previously failing WebKit
cases pass with their unchanged byte/reload/rollback assertions. Firefox is
reserved for Linux CI because the local engine cannot launch.

Rollout/recovery: no database version change or destructive migration. New code
reads both formats; older builds cannot read new byte records. Close old tabs,
export important boards with the new build before rollback, and preserve the
entire database. Restore the compatible build to recover new-format records.
Portable board files are unchanged. Existing legacy Blob data is left intact.
Production remains guest-only. The completed real local backend transport proof
above is unchanged. Final Linux CI, merge, manual release, and exact live-build
verification remain parent gates; this worker does not watch or poll CI.

Final import-capacity identity barrier: 50/50 WebKit repetitions passed (1.6m).
Repeat from `app/` with:

```sh
NOOK_TEST_REPORT=/tmp/nook-pr18-barrier-identity.json NOOK_TEST_OUTPUT=/tmp/nook-pr18-barrier-identity bun run test:e2e --project=webkit e2e/guest.e2e.ts --grep 'slow import uses current capacity' --repeat-each=50
```

Horsemen and state-audit checks: no errors; existing record/terminal-state warnings
remain. No other repository, production backend, or provider configuration changed.
The branch belongs to the existing PR and is not deleted before integration.
The final identity test also passes desktop Chrome and Pixel emulation: 2/2,
using the same command with `--project=desktop --project=mobile` and without
`--repeat-each`. Local diagnostic logs/traces remain under `/tmp/nook-pr18-*`
for parent handoff, including the separate rename/export candidate.


### Rapid rename/export resolution (PR #18)

Baseline: `5b02832b79416923f3943ea03257c424f3619723`. The candidate above
is resolved as an opening-focus race, not a lost committed title. This is a
product fix: a user who selects the title before the opening animation frame
must keep focus there.

Evidence and ordering:

1. All eight retained failure traces (2 in `/tmp/nook-pr18-barrier`, 6 in
   `/tmp/nook-pr18-barrier-final`) contain the card accessible name
   `Sticky note, Butter. New note. Content: Concurrent card.` The former regex
   `/Sticky note.*Concurrent card/` matched the body preview, not the title.
2. An instrumented reproduction on the baseline failed 1/30 WebKit repetitions.
   Its localStorage journal contains only
   `updates: {description: "<p>Concurrent card</p>"}`; there is no title update.
   The subsequent IndexedDB state write has title `New note` and that body.
   Done waits for the update's commit before closing; the downloaded file
   contains the same fields. Log: `/tmp/nook-rename-diagnostic.log`.
3. `fill` focuses/selects the title, then inserts text. The opening
   `requestAnimationFrame` can run between those steps and focus the body.
   Thus input, journal, commit, and export agree, but the input went to the
   wrong field. The blocked file read makes this repeatable to investigate;
   no import commit occurs during the mistaken input.
4. A deterministic regression holds opening animation-frame callbacks, focuses
   and selects the title, then releases them before inserting text. The original
   build fails the title-focus assertion in 3/3 WebKit runs. No delay, retry,
   relaxed assertion, or storage mock is used. Red output and traces:
   `/tmp/nook-rename-red.log`, `/tmp/nook-rename-red.json`, `/tmp/nook-rename-red/`.

The fix leaves focus alone if it is already inside the editor panel. Normal
opening autofocus still runs when focus is outside. Storage transactions,
recovery journals, export format, media records, and legacy reads are unchanged.

Failure modes covered by the new browser regression:

- Opening autofocus steals title input: require title focus after frame release.
- Text goes to the body: require the exact exported title and no such body text.
- Immediate close/export loses input: export immediately after Done and compare.
- Import overwrites the competing card: retain 49/1 capacity result and compare
  the complete card by ID before and after import.
- Durable state differs: reload and compare the complete exported card again.

Repeat from `app/`:

```sh
bun run check
bun run build
NOOK_TEST_REPORT=/tmp/nook-rename-green.json NOOK_TEST_OUTPUT=/tmp/nook-rename-green bun run test:e2e --project=desktop --project=mobile --project=webkit
NOOK_TEST_REPORT=/tmp/nook-rename-repeat.json NOOK_TEST_OUTPUT=/tmp/nook-rename-repeat bun run test:e2e --project=webkit --grep 'rapid title entry' --repeat-each=50
```

Validation: 257 unit tests / 553 assertions, typecheck, lint, and build pass.
The full local browser matrix has 91 passes and 9 existing skips, including the
new regression on desktop Chrome, Pixel emulation, and WebKit. Outputs:
`/tmp/nook-rename-check.log`, `/tmp/nook-rename-build.log`,
`/tmp/nook-rename-green.log`, and `/tmp/nook-rename-green.json`.
These checks use isolated
loopback browser profiles. Linux Firefox/WebKit CI on the pushed head remains a
merge gate. Physical-device tests remain deferred. No provider setup, paid
settings, build-metadata access, merge, or release is part of this correction.

Final controlled-order repeat: 50/50 WebKit runs passed in 2.0 minutes, with
immediate export, 49/1 import, full card identity, and reload checks in every run.
Output: `/tmp/nook-rename-repeat.log`; JSON: `/tmp/nook-rename-repeat.json`.
Horsemen and state-document checks report no errors; pre-existing warnings remain.
The source fix is commit `305d53a`; the following evidence commit records this
repeat. The existing PR branch is retained for parent integration. No release
claim is made. This closes the observed candidate; it does not establish an
atomic export across simultaneous edits in other tabs or signed-in provider use.


## PR #18 release

Released on 2026-11-11. This receipt supersedes the pending Linux and release
statements in the historical sections above. It contains the exact source,
deployment, live checks, and repeat procedure for this guest-only release.

- PR: https://github.com/forsvn-labs/nook/pull/18; head
  `dad9657fc4d15d98b846838ecf81ed8e161f8bde`.
- [Linux run 42991694027](https://github.com/forsvn-labs/nook/actions/runs/42991694027):
  required `guest-regressions` SUCCESS at 09:05:16 UTC. Types, lint, build,
  257 unit tests / 553 assertions, and 103 browser cases passed; nine existing
  skips, zero failures. CodeRabbit SUCCESS. Optional Workers Builds FAILURE;
  no build-metadata or log access was attempted and it was not retried.
- Normal squash merge with `gh pr merge 18 --squash --match-head-commit
  dad9657fc4d15d98b846838ecf81ed8e161f8bde`, no override.
  Merge `0932e8347ccaf23dac014bb8122465f459eb7871` at 09:56:26 UTC.
- Built merged main from `app/` with `BUN_PUBLIC_CONVEX_URL=''
  BUN_PUBLIC_CONVEX_SITE_URL='' bun run build`; output explicitly confirms
  `Convex: unset — guest pasteboard only`. Deployed with `bunx wrangler deploy`.
- Worker `191f0b31-ac86-4492-9680-4b86159df0b3`, deployment
  `2026-11-11T09:56:57.066Z`, 100% traffic confirmed by
  `bunx wrangler deployments list`. Previous version was
  `f6aba290-64f5-4e43-9d85-bc61b14bbe1e`.

### Live results

Both https://nook.forsvn.com and https://nook.levinhhungg.workers.dev:

- 55 static files match local SHA-256 hashes. Seven routes return 200 and
  entry `/chunk-g361aa1h.js`: `/`, `/home`, `/privacy`, `/terms`, `/support`,
  `/login`, `/board/release-smoke`. HTML includes host injection and is not
  claimed byte-identical. Login route delivery is not provider proof.
- Eight targeted live cases passed in 27.6 seconds: media import/reload/export
  and controlled title-focus regression, in Chrome and WebKit, on each host.
  Exact PNG bytes and MIME survive; title focus, immediate export, 49/1 import
  capacity, full card identity, and post-reload export all pass.
- Two asset/route checks passed. Direct Python asset fetching received HTTP 403.
  Same-origin browser requests supplied the comparison. The isolated runner's
  plain favicon fetch failed; a cache-busting query completed all comparisons.
  Cloudflare's injected analytics script remains blocked by the existing CSP.
  No policy, permission, or account setting changed.

Local output under `app/test-results/`: `pr18-ci.log`,
`pr18-release-build.log`, `pr18-release-deploy.log`, `pr18-live.log`,
`pr18-assets.log`, and `pr18-assets.json`. These are ignored run artifacts;
this committed receipt retains the result. Browser contexts closed on runner
exit. No real browser profile or physical device was used.

### Repeat the targeted live run

From `app/`, build the release source first. The following creates disposable
copies of the existing regression runner, changes only the host allowlist, and
adds a MIME assertion. It runs against both live guest hosts in fresh isolated
contexts. It does not enable backend or provider paths.

```sh
python3 - <<'PYRUN'
from pathlib import Path
s = Path('e2e/guest.e2e.ts').read_text()
s = s.replace('["127.0.0.1", "localhost"]', '["nook.forsvn.com", "nook.levinhhungg.workers.dev"]')
s = s.replace('expect(exported.notes[0].blob.dataUrl.split(",")[1]).toBe(png);', 'expect(exported.notes[0].blob.dataUrl.split(",")[1]).toBe(png); expect(exported.notes[0].blob.mime).toBe("image/png");')
Path('e2e/pr18-live.e2e.ts').write_text(s)
Path('pr18-live.config.ts').write_text('''import {defineConfig, devices} from "@playwright/test";
export default defineConfig({testDir:"./e2e", testMatch:"pr18-live.e2e.ts", workers:1, retries:0,
timeout:30000, grep:/media and spaces survive|rapid title entry/,
reporter:[["list"]], outputDir:"test-results/pr18-live", use:{reducedMotion:"reduce"},
projects:["https://nook.forsvn.com","https://nook.levinhhungg.workers.dev"].flatMap(baseURL=>[
{name:baseURL+" chrome",use:{...devices["Desktop Chrome"],channel:"chrome",baseURL}},
{name:baseURL+" webkit",use:{...devices["Desktop Safari"],baseURL}}])});''')
PYRUN
bunx playwright test --config pr18-live.config.ts
rm e2e/pr18-live.e2e.ts pr18-live.config.ts
```

For asset verification, use a fresh isolated browser at each host; hash local
`dist/` files except `index.html` and `_headers`, then compare SHA-256 with
same-origin `fetch(path + '?release=0932e83', {cache: 'reload'})` bytes.
Check the seven routes against the module entry in local `dist/index.html`.
Expected output per host: 55 hashes, seven routes, zero failures.

### Remaining limits and recovery

No paid service, production backend, provider configuration, data deletion,
new migration, or domain change. Physical-device testing remains explicitly
deferred. Real mailbox/Google identity, cross-device sync, native assistive tools,
physical Safari, eviction, OS/power loss, and production DNS/egress controls are
not proved. Firefox proof comes from Linux CI; the local Mac Firefox launch
limit remains. Local backend transport proof above remains valid, not production
backend proof. Automatic-build diagnosis waits for the authorized owner.

Keep the databases and journals. Before rollback, export through this compatible
build; old builds cannot read the new media byte records. No site-data cleanup.

Cleanup: removed this release's temporary live test and config files. Test
contexts closed on completion. Retained ignored logs as run evidence. Safe
`git branch -d verify/local-transport-engines` refused because squash merge does
not establish ancestry; the branch was retained, without force deletion.
Unrelated branches and worktrees were preserved. Horsemen check and
`git diff --check` pass (existing documentation warnings remain).
