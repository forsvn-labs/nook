# Guest media integrity and performance

Baseline: `8a556fd`. Current work is ready for release checks, not yet shipped.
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

Pending PR and final checks. Merge and deployment are separate evidence gates.
