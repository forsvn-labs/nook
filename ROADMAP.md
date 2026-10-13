# nook roadmap

## Current handoff

Record consolidation: 13 October 2026. Delivery dates below retain the source record's dates. This migration does not verify a new release.

State: Ready to review; backend work blocked.

The 8 October handoff records first-paint work in source but not on the live guest pasteboard. Production has no Convex backend.

Next action: Review the first-paint change for a future ship. Sign-in and cross-device sync require a real database and verified secrets; do not supply a fake Convex URL.

## Now

1. Re-prove Convex sync, authentication, guest-card migration, and signed-in file storage when
   there is a database.

## Next

Improve reliability, accessibility, mobile paste confirmation, and recovery from real user
evidence. Keep build, type, and test gates green before changing the canvas engine.

## Later

New collaboration or offline behavior requires a separate product decision. Paid tiers, goals,
and workspace-suite expansion are not on the current roadmap.

## Earlier implementation evidence

The exact dated handoff and its verification details remain in [Git history](https://github.com/forsvn-labs/nook/blob/5fbf879052f1dd10ed63ec06cced401102277249/PROGRESS.md). Recheck recorded branch work before promoting it to active or shipped.
