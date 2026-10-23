# nook roadmap

## Current handoff

Review update: 23 October 2026. The isolated branch
`codex/nook-review-20261022` contains tested fixes for portable-board validation,
guest persistence and editor drafts, mapped-IP fetch guards, cancellation,
image-preview activation, stale card metadata, safe PDF previews for new and
existing guest files, and text-export database work.
Release delivery and verification are tracked in [PR #6](https://github.com/forsvn-labs/nook/pull/6).

Local gates: 209 unit/integration tests, typecheck, lint, production guest build,
and 30 desktop/mobile browser cases pass. The [review record](docs/reviews/2026-10-22.md)
owns the exact coverage and performance comparison. CI status is recorded there
when confirmed.

State: Guest release candidate verified; backend verification remains blocked.
The existing production record has no Convex backend. Authentication, cross-device
sync, ownership enforcement through real sessions, and signed-in media transfer
must be tested against an authorized fixture deployment before enabling them.
Do not supply a fake Convex URL or use production data to fill that gap.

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
