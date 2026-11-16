# Progress

Updated: 2026-11-16 · Stage: live · Health: At risk

The cross-browser media and title fixes, transactional card storage, editor
recovery, and optional support link are live. The disposable backend now passes real local HTTP, auth-session, concurrency, and
scheduler checks. Provider delivery/sign-in and the optional automatic build remain unverified. Evidence below retains its original dates.

Next action: Keep the stack draft until the required merge queue is available.
Native browser setup exceeded the budget; the pinned container is restored. No application
release work remains. Physical-device testing is deferred.

## Shipped

- **Guest canvas** (2026-10-23): People can collect cards and save portable boards in the released guest app.

- **Canvas interaction and design fixes** (2026-11-09): People can paste cards into free space, drag and resize them, use keyboard selection and undo, and see the intended fonts. The release is verified live.

- **Open existing notes** (2026-11-09): A click or touch tap opens the existing note. Double-click no longer creates a blank card. Editing, saving, and reload were verified live.

- **Vietnamese fonts and card footer** (2026-11-09): Vietnamese text renders in one consistent face. The `rich HTML` / `copy CSV` chips no longer cover the timestamp on short cards. The manual release is verified live; the optional automatic build still fails.

- **Reliable media boards** (2026-11-11): Media imports save as one batch. Missing original files stop board downloads instead of producing an incomplete copy. Import, reload, and export were verified live.

- **Card recovery and voluntary support** (2026-11-11): Cards from two tabs survive reload. An immediate editor reload recovers the latest change. The optional support link is live.

- **Cross-browser media and title editing** (2026-11-11): Media bytes and file types survive import, reload, and export. Selecting the title keeps typing in that field. Both public hosts pass live checks.

- **Local backend verification** (2026-11-11): A fresh anonymous Convex backend passes real magic-link HTTP, cookie/JWT sessions, ownership, concurrent writes, migration retry, uploads, scheduling, and logout. Email delivery and Google identity remain external. Cross-browser checks found a media save failure. Media and editor-focus fixes pass local checks; Linux CI and live release checks now pass.

## In progress

- **Faster, reliable CI** (2026-11-16): Audited all 20 available runs (150 requested).
  Eight draft PRs separate measured CI changes. Browser setup is the largest
  delay. Native typechecking, parallel browser cases, a real pre-push hook, exact
  dependency caches, independent jobs, and strict budgets are prepared. The
  split workflow passes in 176 seconds in one run. The budget check correctly
  fails browser setup at 66 seconds and tests at the 60-second ceiling. No
  end-to-end speed target is verified. The no-cost native setup experiment
  took 76 seconds and is rejected; the pinned container remains the draft baseline.

## Blocked

- **Automatic builds** (2026-10-23): The optional build integration fails. Diagnosis needs the authorized build owner.
- **Real signed-in use** (2026-11-11): Real email delivery, Google OAuth, and cross-device sync still need an authorized backend and provider setup. Local backend transport checks need no account or cloud project.

## Up next

- **Device checks**: Physical reader testing is explicitly deferred by Hung. No device copies. Native assistive-tool checks remain unverified.

## Later

- Collaboration or complete offline behavior requires a separate product decision by Hung. No implementation is claimed.

<details>
<summary>Technical details</summary>

| Item                                  | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Faster, reliable CI                   | [Audit and experiment](docs/reviews/ci/2026-11-16.md); [draft PR #20](https://github.com/forsvn-labs/nook/pull/20). Draft PRs #20–#27 contain the changes. Corrected image and later serial runs pass; split jobs exposed a seed overflow, fixed with boundary tests. Budget enforcement exposes setup over 30 seconds. [Current measurements and access needs](docs/reviews/ci/2026-11-16-status.md); [exact stack and no-cost experiment](docs/reviews/ci/2026-11-16-resume.md). No retries or merge.                                                                                                                                                       |
| Card recovery and voluntary support   | [PR #16](https://github.com/forsvn-labs/nook/pull/16); [Evidence and rollout](docs/reviews/2026-11-11-storage-closure.md); 254 tests, typecheck/lint/build, 75 browser cases and 9 skips passed before release; merge `34ff748`; Worker `f6aba290-64f5-4e43-9d85-bc61b14bbe1e` at 100%; [live evidence](docs/reviews/2026-11-11-storage-closure.md#release)                                                                                                                                                                                                                                                                                                   |
| Cross-browser media and title editing | [PR #18](https://github.com/forsvn-labs/nook/pull/18); 257 tests, types, lint, and build pass; 91 local browser passes, 9 existing skips. A controlled frame regression proves and fixes title input redirected into the body; immediate export, import, and reload preserve the edited card in 50/50 WebKit repeats. Linux CI: 257 unit tests / 553 assertions and 103 browser passes, 9 skips. Merged `0932e83`; Worker `191f0b31-ac86-4492-9680-4b86159df0b3` at 100%; 8 live media/title cases pass across both hosts in Chrome/WebKit; [evidence and recovery](docs/reviews/2026-11-11-storage-closure.md#linux-ci-media-compatibility-correction-pr-18) |
| Local backend verification            | `bun test fixtures/convex.test.ts` remains handler proof; `bun tools/run-local-backend.ts` now proves disposable real backend transport; [evidence](docs/reviews/2026-11-11-storage-closure.md#local-transport-and-browser-follow-up)                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Reliable media boards                 | [PR #14](https://github.com/forsvn-labs/nook/pull/14), merge `3a18dfe`; Worker `a350dd5d-0d84-415b-9cec-ee355f8df0ba`; [live checks and measurements](docs/reviews/2026-11-11-media-integrity.md#release)                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Open existing notes                   | [PR #11](https://github.com/forsvn-labs/nook/pull/11); deployed and verified at [nook.forsvn.com](https://nook.forsvn.com); [evidence](docs/reviews/2026-11-09.md#follow-up-existing-card-opening)                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Guest canvas                          | [PR #6](https://github.com/forsvn-labs/nook/pull/6), deployed and verified at [nook.forsvn.com](https://nook.forsvn.com) on 2026-10-23                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Canvas interaction and design fixes   | [PR #9](https://github.com/forsvn-labs/nook/pull/9); deployed and verified at [nook.forsvn.com](https://nook.forsvn.com); [release evidence](docs/reviews/2026-11-09.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Vietnamese fonts and card footer      | [PR #13](https://github.com/forsvn-labs/nook/pull/13), merge `0163147`; Worker `2c753695-081e-4ea1-8ca4-bc51560d45eb`; verified at [nook.forsvn.com](https://nook.forsvn.com); [evidence](docs/reviews/2026-11-09-fonts-and-card-footer.md)                                                                                                                                                                                                                                                                                                                                                                                                                   |

- Media import/export checks: [evidence and repeatable benchmark](docs/reviews/2026-11-11-media-integrity.md). Released manually and verified on both public hostnames on 2026-11-11.
- Canvas fixes: [PR #9](https://github.com/forsvn-labs/nook/pull/9). Local typecheck, lint, 226 unit/integration tests, build, and 50 desktop/mobile browser cases passed; six mouse-only cases are skipped on mobile. Before/after screenshots are attached to the PR.
- Optional Workers Builds cause remains unknown. Build-metadata access was denied; follow BRAIN Access rules.
- Production has no Convex backend. See the [review](docs/reviews/2026-10-22.md).

### Gates

- CI changes must not reach main without the full suite in a required merge queue.
  GitHub rejects rulesets and branch protection on the current private-repository
  plan. Organization runner inventory requires access not held by the current CLI.
  Do not substitute PR selection for the full merge-queue suite.

- The local transport fixture proves loopback auth/session behavior and backend transactions. Provision an authorized deployment and provider setup before enabling signed-in paths live.
- Review fetch policy in a fixture backend before production use. Literal-host tests do not verify DNS rebinding or egress enforcement.
- Keep coverage limits explicit: physical devices (deferred), physical Safari, Firefox on this host, native screen readers, full drag/resize alternatives, and sudden OS/power loss remain unverified. WebKit media compatibility and the Firefox import test correction are recorded in the follow-up evidence; Linux Firefox/WebKit checks pass on the merged PR head. Renderer-crash recovery is tested separately. See the [review checklist](docs/reviews/2026-10-22.md#remaining-checks-and-limits).
- A source commit or passing tests does not establish delivery. A manual release does not repair the automatic build integration.

</details>

## 2026-11-11

- Shipped cross-browser media storage and title focus fixes. Linux checks pass. Both public hosts preserve exact media bytes and title edits through export and reload.

- Shipped card recovery and optional support. Live checks preserved cards across two tabs, recovered an immediate editor reload, and kept imported image bytes intact through export. Both public hosts serve the release.

- Shipped the guest media fixes. Live checks confirmed media import, reload, matching exported bytes, and the missing-media warning. The optional automatic build and real signed-in use remain blocked. The synthetic signed-in fixture now passes locally.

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
