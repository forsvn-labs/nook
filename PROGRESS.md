# Progress

Updated: 2026-11-09 · Stage: live · Health: At risk

The guest-only canvas has a recorded live release. Signed-in paths and the
optional automatic build remain blocked. Evidence below retains its original dates.

Next action: The authorized build owner diagnoses the optional Workers Builds failure without routing around denied access.

## Current state

| State | Item | Evidence | Date |
| --- | --- | --- | --- |
| Shipped | Guest reliability and preview fixes | [PR #6](https://github.com/forsvn-labs/nook/pull/6), verified at [nook.forsvn.com](https://nook.forsvn.com) | 2026-10-23 |
| Ready to ship, not shipped | Guest canvas interaction and visual fixes: paste placement, drag, resize, selection, brand fonts | [PR #9](https://github.com/forsvn-labs/nook/pull/9); local check, build, and 46 desktop/mobile browser cases passed; not merged or deployed | 2026-11-09 |
| Blocked | Optional automatic Workers Builds integration; cause unknown | [PR #6](https://github.com/forsvn-labs/nook/pull/6); build-metadata access denied, see BRAIN Access rules | 2026-10-23 |
| Blocked | Auth, real-session ownership, cross-device sync, guest migration, signed-in media transfer, cloud retry | No authorized fixture backend; production has no Convex backend ([review](docs/reviews/2026-10-22.md)) | 2026-10-23 |
| Next | Guest rehearsal on physical devices and assistive tools | Existing next step; owner not recorded ([review](docs/reviews/2026-10-22.md)) | 2026-10-23 |

## Gates

- Provision an authorized fixture backend before testing signed-in paths or enabling them live.
- Review fetch policy in a fixture backend before production use. Literal-host tests do not verify DNS rebinding or egress enforcement.
- Keep coverage limits explicit: physical devices, Safari, Firefox, native screen readers, full drag/resize alternatives, and crashes without lifecycle events remain unverified. See the [review checklist](docs/reviews/2026-10-22.md#remaining-checks-and-limits).
- A source commit or passing tests does not establish delivery. A manual release does not repair the automatic build integration.

## Later

- Collaboration or complete offline behavior requires a separate product decision by Hung. No implementation is claimed.

## 2026-11-09

- Opened [PR #9](https://github.com/forsvn-labs/nook/pull/9) with canvas fixes:
  free-space paste placement, pan-safe drag with edge auto-pan, a working
  resize grip, keyboard selection actions with undo, and Fraunces/JetBrains
  Mono classes that Tailwind v4 had compiled as font weights. Local evidence:
  226 unit/integration tests, typecheck, lint, build, and 46 browser cases in
  desktop Chrome and Pixel 7 emulation. Physical devices, Safari, Firefox, and
  screen readers remain unverified. Not merged or deployed.

## 2026-11-01

- Migrated the project records to the PROGRESS format without rechecking live
  deployment or provider access. The old STATUS.md and ROADMAP.md are in
  commit `378db6377e8b7d59e20eee5d813c6ffbee7471e1`.

## 2026-10-23

- Shipped the guest-only build from `a0c1166d3da6047c05b19f6f2b72e189f927bc83`
  at [nook.forsvn.com](https://nook.forsvn.com). Worker version
  `d5afc931-6f36-478e-bc2c-65f232d62b63` received 100% traffic ([PR #6](https://github.com/forsvn-labs/nook/pull/6)).
- Delivered draft persistence, portable-board validation, safe PDF previews,
  mapped-IP fetch guards, cancellation, image activation, and metadata fixes.
- Recorded final PR-head CI passing typecheck, lint, 209 unit/integration
  tests, the guest build, and 30 desktop/mobile browser cases. Release checks
  matched 55 non-HTML assets and seven HTML routes, passed 12 desktop/mobile
  checks, and exercised the secondary hostname. No production data was written.
- Recorded 50-text-card exports opening the media database zero times instead
  of 50. Timing samples did not establish a reliable latency improvement.
- Adopted the four root records ([PR #7](https://github.com/forsvn-labs/nook/pull/7)).
  Earlier delivery remains in [CHANGELOG.md](CHANGELOG.md); implementation
  checks and pre-release limits remain in the [dated review](docs/reviews/2026-10-22.md).
