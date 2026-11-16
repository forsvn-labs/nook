# Deterministic import tests — 2026-11-16

Eight-worker local execution exposed two false assumptions in browser tests.
The overlap test delayed file reading by 300 ms, then assumed the second upload
started before that delay elapsed. WebKit created two cards when the first import
finished legally before the second upload. The cancellation test similarly used
600 ms and could navigate after the import had already committed. These are test
ordering defects, not evidence that two sequential imports must deduplicate.

Replace the sleeps with a promise barrier. Wait until file bytes are read and
held before starting the competing upload or navigating. Release only after that
action. The overlap case checks zero cards while blocked, waits for the completed
import, and checks one card again after reload. The cancellation case releases
only after the canvas has unmounted and drains its read continuation before
returning. No timeout increases, retries, or case removals.

Before: the complete local run had 89 passes, 14 failures, nine existing platform
skips. Twelve failures were Mac Firefox startup errors (`Could not find profile
folder`), which also occur in a standalone launch and with TMPDIR=/tmp. They are
not hidden by this test fix. The other two failures are the ordering defects above.
Linux run 43807083862 passed the full 103-case browser suite with two workers.

After: the two changed tests pass all six desktop/WebKit/mobile cases in 4.0
seconds. This is a targeted regression result, not a full-suite pass on this Mac.
The failed-run traces and output remain under `/tmp/nook-ci-audit` for this session.

Reproduce from `app/`, after build and browser installation:

```sh
CI=true NOOK_TEST_REPORT=/tmp/nook-import-barriers/results.json \
  NOOK_TEST_OUTPUT=/tmp/nook-import-barriers/artifacts \
  bun run test:e2e --grep 'overlapping imports|leaving the canvas' \
  --project desktop --project webkit --project mobile
```

This targeted run does not change the CI browser projects. Linux CI still runs
the full matrix including Firefox. The file is formatted to satisfy the new hook.

Negative control: temporarily remove the import-in-progress guard, rebuild, and
run the two desktop tests. The overlap test fails (one failure, one pass, exit 1,
6.4 seconds). Restore the original source and rebuild afterward. The corrected
test detects a real duplicate-import regression; its pass is not vacuous.
