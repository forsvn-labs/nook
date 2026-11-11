# Progress

Updated: 2026-11-11 · Stage: live · Health: At risk

The improved guest canvas is live. Signed-in paths and the
optional automatic build remain blocked. Evidence below retains its original dates.

Next action: The authorized build owner diagnoses the optional Workers Builds failure without routing around denied access.

## Shipped

- **Guest canvas** (2026-10-23): People can collect cards and save portable boards in the released guest app.

- **Canvas interaction and design fixes** (2026-11-09): People can paste cards into free space, drag and resize them, use keyboard selection and undo, and see the intended fonts. The release is verified live.

- **Open existing notes** (2026-11-09): A click or touch tap opens the existing note. Double-click no longer creates a blank card. Editing, saving, and reload were verified live.

- **Vietnamese fonts and card footer** (2026-11-09): Vietnamese text renders in one consistent face. The `rich HTML` / `copy CSV` chips no longer cover the timestamp on short cards. The manual release is verified live; the optional automatic build still fails.

## In progress

- **Reliable media boards** (2026-11-11): Full-board media imports now use one storage transaction in local checks. Failed and cancelled imports, capacity changes, and missing export files have regression coverage. Release checks are in progress.

## Blocked

- **Automatic builds** (2026-10-23): The optional build integration fails. Diagnosis needs the authorized build owner.
- **Signed-in use** (2026-10-23): Sign-in, cross-device sync, guest migration, signed-in media transfer, and cloud retry need an authorized test backend.

## Up next

- **Device checks**: Test the guest canvas on physical devices and with assistive tools. An owner is not yet recorded.

## Later

- Collaboration or complete offline behavior requires a separate product decision by Hung. No implementation is claimed.

<details>
<summary>Technical details</summary>

| Item | Evidence |
| --- | --- |
| Reliable media boards | [Local checks and measurements](docs/reviews/2026-11-11-media-integrity.md); awaiting PR checks and deployment |
| Open existing notes | [PR #11](https://github.com/forsvn-labs/nook/pull/11); deployed and verified at [nook.forsvn.com](https://nook.forsvn.com); [evidence](docs/reviews/2026-11-09.md#follow-up-existing-card-opening) |
| Guest canvas | [PR #6](https://github.com/forsvn-labs/nook/pull/6), deployed and verified at [nook.forsvn.com](https://nook.forsvn.com) on 2026-10-23 |
| Canvas interaction and design fixes | [PR #9](https://github.com/forsvn-labs/nook/pull/9); deployed and verified at [nook.forsvn.com](https://nook.forsvn.com); [release evidence](docs/reviews/2026-11-09.md) |
| Vietnamese fonts and card footer | [PR #13](https://github.com/forsvn-labs/nook/pull/13), merge `0163147`; Worker `2c753695-081e-4ea1-8ca4-bc51560d45eb`; verified at [nook.forsvn.com](https://nook.forsvn.com); [evidence](docs/reviews/2026-11-09-fonts-and-card-footer.md) |

- Media import/export checks: [evidence and repeatable benchmark](docs/reviews/2026-11-11-media-integrity.md). This work is not yet deployed.
- Canvas fixes: [PR #9](https://github.com/forsvn-labs/nook/pull/9). Local typecheck, lint, 226 unit/integration tests, build, and 50 desktop/mobile browser cases passed; six mouse-only cases are skipped on mobile. Before/after screenshots are attached to the PR.
- Optional Workers Builds cause remains unknown. Build-metadata access was denied; follow BRAIN Access rules.
- Production has no Convex backend. See the [review](docs/reviews/2026-10-22.md).

### Gates

- Provision an authorized fixture backend before testing signed-in paths or enabling them live.
- Review fetch policy in a fixture backend before production use. Literal-host tests do not verify DNS rebinding or egress enforcement.
- Keep coverage limits explicit: physical devices, Safari, Firefox, native screen readers, full drag/resize alternatives, and crashes without lifecycle events remain unverified. See the [review checklist](docs/reviews/2026-10-22.md#remaining-checks-and-limits).
- A source commit or passing tests does not establish delivery. A manual release does not repair the automatic build integration.

</details>

## 2026-11-09

- Shipped the canvas interaction and design improvements. Live checks confirmed paste placement, color selection, delete/undo, and reload.

- Opened [PR #9](https://github.com/forsvn-labs/nook/pull/9) with canvas fixes:
  free-space paste placement, pan-safe drag with edge auto-pan, a working
  resize grip, keyboard selection actions with undo, and Fraunces/JetBrains
  Mono classes that Tailwind v4 had compiled as font weights. Local evidence:
  226 unit/integration tests, typecheck, lint, build, and 50 browser cases in
  desktop Chrome and Pixel 7 emulation. Physical devices, Safari, Firefox, and
  screen readers remain unverified. This was the pre-release check; the live release evidence is linked above.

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
