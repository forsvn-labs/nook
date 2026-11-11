# Guest media integrity and performance

Baseline: `8a556fd`. Released manually and verified live on 2026-11-11.
This record covers guest media import/export. It does not establish signed-in
security or repair the optional Workers Builds integration.

## Measured result

Same machine, local production builds, Chrome, 50 files of 64 KiB each,
one warmup and nine fresh browser contexts per build. External requests blocked.

| Measure | Before | After |
| --- | ---: | ---: |
| IndexedDB opens per import | 50 | 1 |
| Median media write interval | 8.8 ms | 1.8 ms |
| Median file-picker to 50 rendered cards | 344.3 ms | 315.8 ms |
| p95 file-picker to rendered cards | 446.2 ms | 433.7 ms |

Database opens fall 98%; median storage time falls about 80%. The small sample
shows about 8% lower end-to-end median, not a general latency guarantee.
React rendering and browser/file-picker work still dominate the full interval.
Earlier runs overlapped browser tests and were noisy; these samples ran after
the suite finished. Raw values are in the artifact paths below.

## Failure modes and fixes

Tests first reproduced partial writes, false cache success, capacity races,
duplicate imports, stale completion after navigation, missing export bytes,
and private backend IDs in exports. A media batch now commits atomically.
Transaction aborts reject and handles close on success and failure. Imports
read current capacity and refuse a late partial append. Uncommitted staged IDs
are cleaned up after cancellation or rejection. Exports reject missing original
media and omit backend storage IDs. Concurrent preview reads and full-board
export reads share transactions without a long-lived byte cache.

Existing malformed-file, HTML-as-PDF, URL validation, quota retry, media-byte
round trip, and canvas gesture tests remain in the suite. The scoped state
analysis and remaining limits are in [state-machines.md](../state-machines.md).

## Verification and artifacts

From `app/`:

```sh
bun install --frozen-lockfile
bun run check
bun run build
NOOK_TEST_REPORT=/tmp/nook-e2e-final-20261111.json NOOK_TEST_OUTPUT=/tmp/nook-e2e-final-20261111 bun run test:e2e
node tools/measure-media-import.ts
# Same command against the preserved old build:
NOOK_PREVIEW_DIR=/tmp/nook-baseline-dist-20261111 node tools/measure-media-import.ts
```

- Baseline: 227 unit/integration tests passed.
- New regression tests failed against baseline before fixes. Logs:
  `/tmp/nook-media-before-20261111.log`, `/tmp/nook-integrity-before-20261111.log`,
  `/tmp/nook-e2e-before-20261111.log`, `/tmp/nook-cancel-before-20261111.log`.
- Current typecheck/lint and 236 unit/integration tests passed;
  `/tmp/nook-final-check-20261111.log`.
- Browser evidence: final full run passed 72 cases, with 8 device-specific
  skips, across desktop Chrome and Pixel emulation. Logs:
  `/tmp/nook-e2e-final-20261111.log`; results and artifacts use the paths above.
- Raw benchmark: `/tmp/nook-media-benchmark-before-20261111.json` and
  `/tmp/nook-media-benchmark-after-20261111.json`.
- Cap before/after captures: `/tmp/nook-media-before-20261111.png` and
  `/tmp/nook-media-after-20261111.png`. Only the isolated Nook fixture window
  was captured. These files are PR attachments, not committed assets.
- Manual deploy dry-run passed with no backend bindings. Build-metadata access
  was not attempted. Shared preview snapshots timed out twice; isolated
  `agent-browser` verified the new missing-media warning.

## Free-core support options

No existing donation or payment route was found in the application pages.
No payment link, account, tier, ad, or charge was added. The free core stays free.
If Hung later supplies an existing authorized support URL, a small optional
“Support Nook” link on the About page could accept voluntary contributions
without limiting cards or storage features. Paid tiers and desktop upsells
remain excluded. No revenue result is claimed.

## Release

[PR #14](https://github.com/forsvn-labs/nook/pull/14) merged normally on
2026-11-11 at 03:53 UTC, with no admin override. Its checked head was
`5fd25170af648d60a4197150400529f1f04a2748`; squash merge
`3a18dfe7fdf63a1d78459c3ef743f2356316db31` has the same source tree.
`guest-regressions` and `CodeRabbit` passed at that head; there were no submitted
human reviews. The sole failed check was the documented optional
`Workers Builds: nook` integration. No build-metadata or log endpoint was
accessed, and no branch protection, access, domain, or account setting changed.
The native GitHub connector returned 404; the existing authorized GitHub CLI
completed the normal merge.

The documented `bun run build` / `bunx wrangler deploy` route produced Worker
version `a350dd5d-0d84-415b-9cec-ee355f8df0ba`. Build output confirmed
`Convex: unset — guest pasteboard only`. No backend, auth, payment, or charge
was added. Deployment succeeded; it does not repair the optional build.

Live evidence from an isolated agent-browser Chrome session:

- Both `https://nook.forsvn.com` and
  `https://nook.levinhhungg.workers.dev` matched the local build in all 61
  comparisons each: 56 public files plus `/`, `/about`, `/terms`, `/privacy`,
  and `/login`. SHA-256 comparisons include the HTML and JavaScript entry.
- On the custom domain, two PNG cards imported and survived reload. The
  downloaded board preserved both media payloads byte-for-byte and omitted
  the fixture backend storage IDs.
- Importing a card with no original media produced the expected export
  warning: “Original media is missing. This board cannot be exported safely.”
- No browser page errors were reported. The isolated browser was closed.
- Direct Python HTTP requests returned 403 for both public hosts. That attempt
  did not prove artifact equivalence. The successful comparisons above used
  same-origin fetch in the already authorized, isolated browser. No Cloudflare
  management metadata was requested.

### Release artifacts and repeat commands

Main record: this document. It links the measured implementation result to the
live release. Local raw evidence is under
`app/test-results/release-20261111/` (ignored by Git):

- `build.log`, `deploy.log`: build and deployment output, including Worker version.
- `assets-browser.json`, `assets-workers-browser.json`: successful hashes and HTTP
  status for each public file and route. `assets.json` and `assets-summary.json`
  retain the failed direct HTTP attempt.
- `media.nook.json`, `missing.nook.json`: synthetic import fixtures;
  `export.nook.json`: the downloaded board used for byte comparison.
- `media-live.png`, `missing-media-live.png`, `missing-media-snapshot.txt`:
  live guest evidence. These are local verification artifacts, not committed assets.
- `verify-assets-browser.js`: repeat the artifact comparison against this build.

Repeat from the repository root with a new isolated session, after building the
same release source. Browser refs change, so take a fresh snapshot before each
file upload or download:

```sh
agent-browser --session nook-release-check open https://nook.forsvn.com
agent-browser --session nook-release-check eval --stdin < app/test-results/release-20261111/verify-assets-browser.js
agent-browser --session nook-release-check snapshot -i
# Upload media.nook.json through the Open a Nook file ref, reload, and download.
# Compare both exported blob.dataUrl values with the fixture; fields must omit storageId.
# Upload missing.nook.json, click download, and check the exact warning above.
agent-browser --session nook-release-check open https://nook.levinhhungg.workers.dev
agent-browser --session nook-release-check eval --stdin < app/test-results/release-20261111/verify-assets-browser.js
agent-browser --session nook-release-check close
```

These local files are not proof of remote Drive archival. Signed-in media and
backend security still need an authorized fixture backend. Concurrent tabs can
still overwrite guest state; lifecycle flush does not cover a browser/OS crash
with no lifecycle event. Physical devices, Safari, Firefox, and native screen
readers remain unverified. The live check was desktop Chrome; the 72 passing
browser cases and eight skips above are the earlier local/CI fixture evidence.
The timing sample remains a local measurement, not a production latency promise.
