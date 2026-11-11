# State machines

Audit baseline: `266c13d5b4d573ae4d97aa7982b6d6abd55dd591` on 2026-11-11 (Linux CI media compatibility follow-up).
Scope: guest cards, editor recovery, import cancellation, and cloud auth/media/migration handlers. Earlier canvas evidence retains its date.
Method: E1 executed browser regressions; E2 traced writes. No production data writes.

## Summary

| Machine | States | Confirmed | Fixed | Open issues |
| --- | --- | --- | --- | --- |
| capture | 4 | 1 | 1 | 0 |
| card-delete | 3 | 0 | 0 | 0 |
| geometry | 2 | 1 | 1 | 0 |
| guest-storage | 4 | 3 | 3 | 0 |
| cloud-auth-media | 4 | 4 | 4 | 0 |
| guest-media | 4 | 1 | 1 | 0 |
| editor-focus | 3 | 1 | 1 | 0 |

## Inventory and exclusions

| Machine | Subject and encoding | Writers and readers | Authority | Scope |
| --- | --- | --- | --- | --- |
| capture | Draft, then card with optional blob | Ingest hook, guest store, media renderer | Guest store and IndexedDB | Changed placement path |
| card-delete | Card `trashed`, UI tear timer | Workspace, guest actions, trash UI | Guest store | Changed bulk delete/undo |
| geometry | DOM preview and card coordinates | Drag/resize handlers, workspace, guest actions | Guest store | Changed geometry commit paths |
| board-pack | Import/export and guest replacement | Board-pack hook and library | Existing import validation | Unchanged; existing browser suite covers it |
| editor-draft | Editor content, autosave/exit flush | Note editor and pending storage | Existing guest draft handling | Storage unchanged; opening focus covered below |
| editor-focus | Pending frame, active editor, closed | Note editor and browser focus | DOM activeElement | Opening autofocus must preserve a selected field |
| cloud-auth-media | Sessions, ownership, uploads, migration | Convex and auth code | Backend | Included: convex-test plus disposable real local backend transport; absent in guest release |
| viewport-selection | Pan, zoom, selection, hover | Canvas/UI stores | Client only | Cosmetic unless it commits geometry or deletion above |

## Machines

### Machine: capture · Guest card capture

- **States:** `draft`, `card`, `media-ready`, `refused`
- **Initial:** `draft`
- **Terminal:** `media-ready`, `refused`
- **Subject:** one paste/drop item
- **Encoding:** draft exists; created card ID; optional IndexedDB blob
- **Authority:** `useGuestStore.actions.createNote` and `putGuestBlob`

| State | Meaning | Entered when | Permits |
| --- | --- | --- | --- |
| `draft` | Parsed item awaiting creation | Clipboard/file parse succeeds | Create or reject |
| `card` | Card exists; media may still be pending | Synchronous guest store write | Display text, store media |
| `media-ready` | Original media is saved locally | IndexedDB write resolves | Display/export |
| `refused` | Item cannot be created | Invalid draft or active-card limit | Correct input and retry |

#### Transitions

| From | Event | Guard | To | Effects | Evidence |
| --- | --- | --- | --- | --- | --- |
| `draft` | create | Active count below limit | `card` | Serialize ingest batches, choose placement, commit card | `app/src/hooks/use-canvas-ingest.ts` `persistDrafts`; `app/src/lib/guest-store.ts` `createNote` |
| `draft` | reject | Invalid input or active limit reached | `refused` | Show refusal; stop batch at limit | `app/src/hooks/use-canvas-ingest.ts` |
| `card` | save-media | Draft has blob | `media-ready` | IndexedDB write | `app/src/lib/guest-blobs.ts` `putGuestBlob` |
| `card` | media-error | Blob write rejects | `card` | Show error; retain card and session preview | `app/src/hooks/use-canvas-ingest.ts` |

#### Invariants

| ID | Invariant | Enforced by | Evidence |
| --- | --- | --- | --- |
| INV-01 | Two guest captures in one event turn use the latest occupied positions | Direct guest-store read for each draft, before synchronous creation | `app/src/components/canvas/BoardWorkspace.tsx` `occupiedRects` |
| INV-02 | Active guest cards cannot exceed the plan limit | Count and append share one IndexedDB readwrite transaction | `app/src/lib/guest-store.ts` `createNote` |

#### Timers and async edges

Clipboard data is snapshotted before awaiting file parsing. Media parsing and
IndexedDB writes can yield. Placement is recalculated for each draft immediately
before creation. Card state commits through IndexedDB; editor input first enters a synchronous journal.
There is no automatic media retry. A user repeat paste creates a new card by design.

#### Bypasses

Board imports have their own validation and explicit coordinates. Manual dragging
can intentionally overlap cards. Free-space search is bounded, so a packed region
may fall back to overlap. INV-01 concerns stale reads, not an unlimited packing promise.

### Machine: card-delete · Guest delete and undo

- **States:** `active`, `tearing`, `trashed`
- **Initial:** `active`
- **Terminal:** none
- **Subject:** one card, optionally part of a selected batch
- **Encoding:** UI timer/optimistic set and durable `trashed` flag
- **Authority:** `useGuestStore.actions`

| State | Meaning | Entered when | Permits |
| --- | --- | --- | --- |
| `active` | On board | Create or restore | Edit, move, delete |
| `tearing` | Delete animation pending | Workspace delete action | Cancel by unmount or commit trash |
| `trashed` | Hidden, data retained | Guest trash write | Restore subject to capacity |

#### Transitions

| From | Event | Guard | To | Effects | Evidence |
| --- | --- | --- | --- | --- | --- |
| `active` | delete | No existing tear timer for ID | `tearing` | Remove selection; schedule tear | `app/src/components/canvas/BoardWorkspace.tsx` `trashMany` |
| `tearing` | timer | Workspace still mounted | `trashed` | Forget group membership; one bulk guest write; show undo | `app/src/components/canvas/BoardWorkspace.tsx` `trashMany` |
| `tearing` | unmount | Timer has not fired | `active` | Clear timers; no durable delete | `app/src/components/canvas/BoardWorkspace.tsx` `tearTimersRef` |
| `trashed` | undo | Active count excluding this ID below limit | `active` | Clear trash flag; retain card data and media | `app/src/lib/guest-store.ts` `restoreNote` |
| `trashed` | full-board-undo | Active limit reached | `trashed` | Reject and show error | `app/src/lib/guest-store.ts` `restoreNote` |

#### Invariants

| ID | Invariant | Enforced by | Evidence |
| --- | --- | --- | --- |
| INV-03 | Trash/restore retains card content and media | Patch only trash fields; no blob removal | `app/src/lib/guest-store.ts` |
| INV-04 | Restore never exceeds active-card limit | Synchronous count and write per restored ID | `app/src/lib/guest-store.ts` `restoreNote` |

#### Timers and async edges

Tear delay is zero with reduced motion, otherwise `TEAR_DURATION_MS`. Unmount clears
timers. Duplicate requests during tearing are filtered by ID. Repeated store trash
writes do not create cards. Bulk undo calls individual restores: if capacity has
since filled, restore can be partial and reports an error. Group membership is not
restored by undo; this is existing single-card behavior, not a full-board rollback.

#### Bypasses

Trash UI and single-card shortcuts call the same store actions. Import replaces
the guest board through its own validated path. No guest server or webhook exists.

### Machine: geometry · Card geometry preview and commit

- **States:** `stored`, `preview`
- **Initial:** `stored`
- **Terminal:** none
- **Subject:** card position or dimensions
- **Encoding:** DOM transform/size versus guest card coordinates/dimensions
- **Authority:** guest store; DOM preview is temporary

| State | Meaning | Entered when | Permits |
| --- | --- | --- | --- |
| `stored` | DOM reflects stored geometry | Render or successful commit | Start gesture or keyboard update |
| `preview` | Gesture changes DOM only | Activated drag or resize | Commit or cancel |

#### Transitions

| From | Event | Guard | To | Effects | Evidence |
| --- | --- | --- | --- | --- | --- |
| `stored` | pointer-start | Matching primary pointer; drag passes activation threshold | `preview` | Capture origins and live viewport | `app/src/hooks/use-drag-engine.ts`; `app/src/components/cards/ResizeHandle.tsx` |
| `preview` | pointer-move | Pointer ID matches | `preview` | Update DOM geometry; drag follows viewport | `app/src/hooks/use-drag-engine.ts`; `app/src/components/cards/ResizeHandle.tsx` |
| `preview` | release | Pointer ID matches | `stored` | Commit position or bounded size | `app/src/components/canvas/BoardWorkspace.tsx`; `app/src/components/cards/ResizeHandle.tsx` |
| `preview` | cancel | Escape or matching pointercancel | `stored` | Restore origin geometry | `app/src/hooks/use-drag-engine.ts`; `app/src/components/cards/ResizeHandle.tsx` |
| `stored` | keyboard | Selected card or focused resize handle | `stored` | Commit bounded size or nudge | `app/src/components/canvas/BoardWorkspace.tsx`; `app/src/components/cards/ResizeHandle.tsx` |

#### Invariants

| ID | Invariant | Enforced by | Evidence |
| --- | --- | --- | --- |
| INV-05 | Cancel does not commit the preview geometry | Restore origins and skip mutation | `app/src/hooks/use-drag-engine.ts`; `app/src/components/cards/ResizeHandle.tsx` |
| INV-07 | An ordinary card click reaches its editor; card double-click never creates a new note | Capture only after drag activation; card shells are interactive surfaces | `app/src/hooks/use-drag-engine.ts`; `app/src/hooks/use-canvas-interaction.ts` |
| INV-06 | Resize uses positive bounded dimensions | Clamp to 160–800 | `app/src/lib/canvas-geometry.ts` |

#### Timers and async edges

Pointer tracking preserves the original click target until the drag activation threshold is crossed. Only an activated drag captures the pointer.

Drag edge-pan uses animation frames and live viewport subscriptions, stopped on
gesture end. Store writes are synchronous in guest mode. Durable browser storage
is debounced. Failed cloud writes are outside this release's verified scope.

## Findings

| ID | Severity | Status | Machine | Finding | Evidence | Issue |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | Medium | Fixed | capture | INV-01: same-turn captures read a stale React snapshot and stack cards | E1: `test: pastes in one event turn do not reuse stale card positions` failed on both browser projects before fix | I-01 |
| F-02 | Medium | Fixed | geometry | INV-07: early pointer capture retargets clicks to a shell that the canvas treats as empty space | `app/e2e/canvas.e2e.ts` — E1 click and double-click tests failed on both projects; live double-click created a second card | I-02 |

| F-03 | High | Fixed | guest-storage | INV-10: stale whole-board writes remove newer cards | E1: `test: stale memory cannot remove a card written by another tab`; Chromium two-tab barrier race | I-03 |
| F-04 | High | Fixed | guest-storage | INV-11: acknowledged cards exist only in a debounce queue | E1: `test: acknowledged create survives reload without lifecycle or timer` | I-03 |
| F-05 | Medium | Fixed | guest-storage | INV-12: quota failures report success and corrupt JSON is replaced | E1: `app/src/__tests__/guest-durability.test.ts` | I-03 |
| F-06 | High | Fixed | cloud-auth-media | INV-13: migration silently drops cards then returns imported | E1: `test: fixture: over-limit migration fails atomically instead of silently dropping cards` | I-04 |
| F-07 | Medium | Fixed | cloud-auth-media | INV-14: deleted storage IDs can be claimed | E1: `app/fixtures/convex.test.ts` | I-04 |
| F-08 | High | Fixed | cloud-auth-media | INV-14: deleting one board removes media referenced by another | E1: `test: fixture: deleting one board preserves media referenced by another board` | I-04 |
| F-09 | High | Fixed | cloud-auth-media | INV-13: missing guest media is silently omitted from migration | E1: `test: missing original media aborts migration and keeps browser cards` | I-04 |

| F-10 | Medium | Fixed | guest-media | INV-15: valid media cannot commit on WebKit when raw Blob storage fails | E1: `app/e2e/guest.e2e.ts` media cases fail on Linux run 42987803381 and locally before fix | I-05 |

| F-11 | Medium | Fixed | editor-focus | INV-17: delayed opening focus redirects title input into the body | E1: `app/e2e/guest.e2e.ts` rapid title entry fails 3/3 on baseline WebKit; all 8 earlier failure traces agree | I-06 |

## Issues

| ID | Priority | Status | Findings | Title | Link |
| --- | --- | --- | --- | --- | --- |
| I-01 | P2 | Fixed | F-01 | Read authoritative guest positions for each capture | [PR #9](https://github.com/forsvn-labs/nook/pull/9) |

| I-02 | P2 | Fixed | F-02 | Preserve ordinary card clicks until drag activation | [PR #11](https://github.com/forsvn-labs/nook/pull/11) |

| I-03 | P1 | Fixed | F-03, F-04, F-05 | Transactional guest cards and editor recovery | [PR #16](https://github.com/forsvn-labs/nook/pull/16) |
| I-04 | P1 | Fixed | F-06, F-07, F-08, F-09 | Refuse incomplete migration and preserve media references | [PR #16](https://github.com/forsvn-labs/nook/pull/16) |

| I-05 | P2 | Fixed | F-10 | Store exact bytes while preserving legacy Blob reads | [PR #18](https://github.com/forsvn-labs/nook/pull/18) |

| I-06 | P2 | Fixed | F-11 | Preserve focus already inside the editor | [PR #18](https://github.com/forsvn-labs/nook/pull/18) |

## Fix log

| Finding | Fix | Tests | Commit | Date |
| --- | --- | --- | --- | --- |
| F-01 | Read current guest store and recalculate each draft placement | Same-turn paste browser test | `e13b863` | 2026-11-09 |

| F-02 | Defer pointer capture until drag activation and classify card shells as interactive | Click/edit/reload, double-click, touch tap, and typed-card regressions | `449f3c6` | 2026-11-09 |

| F-03 | IndexedDB read/check/write transaction | Independent-tab barrier races and stale-memory test | `ba2c03c` | 2026-11-11 |
| F-04 | Commit acknowledgment plus editor journal | Immediate reload and renderer-crash tests | `ba2c03c` | 2026-11-11 |
| F-05 | Abort failures and preserve legacy JSON | Quota, corruption, and retry tests | `ba2c03c` | 2026-11-11 |
| F-06 | Reject invalid or over-limit migration | Convex fixture rollback and 50-card boundary | `ba2c03c` | 2026-11-11 |
| F-07 | Require existing storage before claim | Deleted-media claim fixture | `ba2c03c` | 2026-11-11 |
| F-08 | Delete media only after removing its final reference | Shared-media board deletion fixture | `ba2c03c` | 2026-11-11 |
| F-09 | Reject missing guest originals | Missing-media migration regression | `ba2c03c` | 2026-11-11 |

| F-10 | Prepare byte records before one atomic transaction; read both formats | WebKit import/reload/export and rollback/retry; media-storage unit boundaries | PR #18 | 2026-11-11 |

| F-11 | Skip opening autofocus when focus is already inside the panel | Controlled frame, immediate export, import identity, reload | PR #18 | 2026-11-11 |

## Candidates and open questions

- Geometry preview rollback after a failed signed-in mutation needs an authorized backend test.
- Renderer-crash card recovery is verified. OS/power loss, storage eviction, and groups/viewport atomicity remain outside the claim.
- Unmount during an active drag may retain the viewport subscription; not exercised by the release suite.
- Physical touch, native screen readers, Safari, and Firefox are not covered by the Chrome fixtures.
- The rapid rename/export candidate is resolved as F-11. All eight retained failures wrote the requested text into the body after opening autofocus stole title focus. The old visible-title regex also matched the body preview. See the rapid rename/export resolution in `docs/reviews/2026-11-11-storage-closure.md`.
- This is a scoped release audit, not a complete backend or whole-application audit.

## Changelog

| Date | Change | Commit |
| --- | --- | --- |
| 2026-11-09 | Guest PR lifecycle review and rapid-paste regression | PR #9 |

## 2026-11-11: Guest media and portable-board extension

Baseline: `8a556fd`. Scope: browser-local import/export and media transactions.
No delegated or adversarial review. Evidence: unit fault injection with
fake-indexeddb, and isolated Chrome/Pixel fixtures. See
[measurements and commands](reviews/2026-11-11-media-integrity.md).

| State | Allowed transition | Invariant / failure behavior |
| --- | --- | --- |
| Idle | Read one selected file | A second import on the same mounted canvas is ignored while busy |
| Reading | Validate, or cancel on board change/unmount | Recheck current context before parsing and use current guest capacity |
| Validated | Stage all selected media in one write transaction | Error or abort rolls back every write; no success cache |
| Media committed | Append the whole selected card batch | Recheck capacity and cancellation in the metadata transaction; reject the batch |
| Cards committed | Publish groups and viewport in the same context | Stale completion cannot change another board's groups or view |
| Cancelled / rejected | Delete only this import's staged IDs and revoke their previews | Cleanup is best effort if storage itself remains unavailable |
| Exporting | Read the media snapshot, then encode and download | Missing required original bytes reject export; backend IDs are omitted |

Confirmed baseline failures (each reproduced before its fix):

- Fifty media files opened 50 databases and committed 50 independent writes.
- A failure at the second write left the first file orphaned.
- A failed write was still readable from memory as if it had succeeded.
- Slow import used stale capacity and reported cards it had not added.
- Two overlapping file selections duplicated cards.
- Leaving the canvas during file reading did not prevent late card creation.
- Missing original media still produced a successful but incomplete download.
- Portable metadata carried unnecessary backend storage identifiers.

Read batching now combines same-turn card preview/export-control reads, then
forgets the batch. There is no persistent byte cache when IndexedDB is present.
This prevents a cached successful read from hiding later deletion or replacement.
A full media export issues its reads together in one transaction. Empty text
exports still need no media database.

Historical PR #14 limit: metadata and media used separate stores. The extension
below moves card metadata to transactional IndexedDB and adds editor recovery.
Media and card commits remain separate; a process interruption can leave unused
bytes. Groups and viewport remain separate. No whole-board crash atomicity,
real provider login, or real Convex concurrency proof is claimed. Object-URL previews remain
session state. A missing IndexedDB uses the existing memory-only fallback.
The 50-card, 128 MB file, and per-media limits remain; very large valid files can
still occupy substantial decoding memory. Canvas virtualization was not added:
the measured target is the supported full 50-card board.


### Machine: guest-storage · Card persistence and recovery

- **States:** `legacy`, `committed`, `journaled`, `refused`
- **Initial:** `legacy`
- **Terminal:** none
- **Authority:** `transactGuestNotes` in `app/src/lib/guest-database.ts`
- **Subject:** the `state/notes` row in `nook-guest-state`, plus unique editor journal keys
- **Encoding:** notes and per-writer replay watermarks share one IndexedDB row. Legacy storage is retained untouched.

| State | Meaning | Entered when | Permits |
| --- | --- | --- | --- |
| `legacy` | No new database row | First visit after upgrade | Read legacy and commit once |
| `committed` | Cards and replay markers committed | Transaction complete | Read, mutate, export |
| `journaled` | Editor input durable in a unique localStorage key | Input event writes before awaiting | Replay or retain on failure |
| `refused` | Quota, corruption, cancellation, capacity, or storage failure | Guard or transaction rejects | Keep original; correct condition and retry |

#### Transitions

| From | Event | Guard | To | Effects | Evidence |
| --- | --- | --- | --- | --- | --- |
| `legacy` | initialize | Legacy JSON is an array of identified cards | `committed` | Copy into new DB without changing legacy | `app/src/lib/guest-database.ts` |
| `legacy` | refuse | Invalid JSON or unavailable storage | `refused` | Leave original untouched | `app/src/lib/guest-database.ts` |
| `committed` | change | Current capacity and optional import context permit | `committed` | Read/check/write in one transaction; then notify tabs | `app/src/lib/guest-store.ts` |
| `committed` | edit | Journal write succeeds | `journaled` | Unique writer/sequence record stores changed fields | `app/src/lib/guest-database.ts` |
| `journaled` | replay | Writer sequence exceeds stored watermark | `committed` | Patch existing IDs only; commit watermark; remove processed keys afterwards | `app/src/lib/guest-database.ts` |
| `journaled` | retry-failure | Storage unavailable | `refused` | Retain journal and original database | `app/src/lib/guest-database.ts` |
| `committed` | reject | Capacity, quota, or cancelled context | `refused` | Abort metadata transaction | `app/src/lib/guest-store.ts` |
| `refused` | retry | Cause resolved | `committed` | Re-read authority; apply or replay once | `app/src/lib/guest-database.ts` |

#### Invariants

| ID | Invariant | Enforced by | Evidence |
| --- | --- | --- | --- |
| INV-10 | One tab cannot replace unrelated cards from stale memory | Serialized IndexedDB readwrite transaction | `app/e2e/durability.e2e.ts` |
| INV-11 | Successful card actions have committed storage | Resolve on transaction complete; input journal precedes async editor save | `app/src/lib/guest-database.ts` |
| INV-12 | Failure preserves old data and does not acknowledge an unsaved change | Abort/reject, no legacy overwrite, no migration-wide blob deletion | `app/src/__tests__/guest-durability.test.ts` |

No card debounce remains. Editor journal replay occurs on startup, notification,
and mutation. Notifications carry no card data and are not the authority.
An interrupted cleanup replays no applied writer sequence. A cleared card is not
resurrected by a journal patch. Imported IDs dedupe. Migration removes only cards
identical to its successful upload snapshot; edited/new cards and blobs remain.
Per-writer watermarks grow with editor sessions; there is no destructive compaction.
Same-field competing edits use commit order; this is not collaborative text editing.

Race evidence: two independent Chromium pages enqueue behind an explicit barrier,
50 repetitions, then compete for the final card slot. Read/check/commit serializes;
one final-slot writer succeeds and one refuses. A renderer is crashed through CDP
without pagehide; the surviving/reloaded page reads committed cards. Unit tests use
fake-indexeddb and cannot establish browser or real backend scheduling alone.

### Machine: cloud-auth-media · Fixture auth, migration, and files

- **States:** `unauthenticated`, `empty`, `imported`, `refused`
- **Initial:** `unauthenticated`
- **Terminal:** none
- **Authority:** Convex mutations and Better Auth component
- **Subject:** session, boards, notes, ownedFiles, storage records
- **Encoding:** valid session plus ownership and referenced storage IDs

| State | Meaning | Entered when | Permits |
| --- | --- | --- | --- |
| `unauthenticated` | Missing or expired session | No valid synthetic session | Empty queries; writes refused |
| `empty` | Valid owner with no boards | Fixture creates session | All-or-nothing migration |
| `imported` | Account has a board | Valid migration/create | Owner writes; migration retry returns not-imported |
| `refused` | Invalid ownership, limits, media, mapping | Mutation or preparation rejects | Keep guest cards; retry valid payload |

#### Transitions

| From | Event | Guard | To | Effects | Evidence |
| --- | --- | --- | --- | --- | --- |
| `unauthenticated` | authenticate-fixture | Synthetic unexpired user/session | `empty` | No email/OAuth or external provisioning | `app/fixtures/convex.test.ts` |
| `empty` | import | Valid mappings, limits, and owned media | `imported` | One mutation writes all boards/cards | `app/convex/migration.ts` |
| `empty` | reject-import | Invalid mapping, limit, or ownership | `refused` | Mutation rolls back; guest source stays | `app/fixtures/convex.test.ts` |
| `refused` | retry | Valid owner and payload, no board exists | `imported` | Retry commits all rows | `app/convex/migration.ts` |
| `imported` | duplicate-import | Board already exists | `imported` | No second import; source is not cleared on not-imported | `app/convex/migration.ts` |
| `imported` | remove-board | Actor owns board | `imported` | Delete its notes, then delete only unreferenced media | `app/convex/boards.ts` |

#### Invariants

| ID | Invariant | Enforced by | Evidence |
| --- | --- | --- | --- |
| INV-13 | Successful migration does not silently omit requested cards or missing originals | Preflight limits/mapping; missing-media rejection; transactional rollback | `app/convex/migration.ts`; `app/src/lib/guest-migration.ts` |
| INV-14 | Foreign actors cannot mutate an owner's board/media; shared media survives one reference deletion | Owner guards, existing storage check, remaining-reference check | `app/convex/files.ts`; `app/fixtures/convex.test.ts` |

Fixture replay simulates lost responses by repeating the handler after commit.
No network login/transport retries, real Convex OCC race, DNS egress, or provider
session exchange is proven. Uploaded-but-unreferenced cloud files may remain after
interruption; no production cleanup or repair is performed. Production stays guest-only.

## Issue drafts

PROGRESS is the active project tracker. I-03 and I-04 above group the implemented
changes; no new external tracker was introduced. Red evidence is in
`/tmp/nook-durability-red.log`, `/tmp/nook-convex-red.log`, and
`/tmp/nook-migration-red.log`. The first browser implementation (Web Locks plus
localStorage) failed the independent-page race and was replaced with IndexedDB.
Run `bun run check`, `bun run build`, and `bun run test:e2e` from `app/`.

## Rollout and remaining boundaries

No destructive migration, production data repair, auth enablement, paid route,
or denied build-metadata access. Preserve the old localStorage key and existing
media database. A rollback to an old build cannot read the new database: export
through the new version first or restore it. Old tabs' edits remain in their legacy
board and need export before reload. Never clear site data as a repair step.

Groups, viewport, and media are separate authorities. Concurrent space edits and
whole-board crash atomicity remain limitations; staged unused media is safe to
retain. Physical devices, native assistive tools, OS/power failure, real provider
login remain unverified. Real local backend concurrency is verified below. The voluntary support link
has no payment/account state inside Nook; GitHub owns that external flow.


## Local transport verification follow-up

`app/tools/run-local-backend.ts` runs a fresh actual Convex backend, then
`app/tools/transport-check.ts` exercises the unchanged handlers over HTTP.
INV-13 and INV-14 pass with rollback, response loss after commit, independent
clients, actual uploads, and media reference deletion. Real magic-link HTTP routes
issue cookies and a JWT; logout revokes the session and the issued JWT loses write
access. The test-only internal token lookup substitutes for email delivery, not
external identity proof. Scheduler probes confirm failed mutations enqueue no job
and committed jobs execute; the application itself has no scheduled jobs.

The two-tab group/viewport test confirms the existing snapshot rule: the last
whole-group snapshot wins, and the viewport is a coherent last-writer tuple.
Competing space creation is not merged. Neither authority removes cards or writes
into another board. This is the recorded limitation, not a new collaboration
invariant. No production state transition changed and no new fault was confirmed.
Nine targeted WebKit storage cases pass, including 50 independent-page races.
Firefox launch fails on this Mac. The initial WebKit host-only conclusion was
superseded by Linux CI media failures; see the compatibility extension below.
Physical reader testing is deferred.
See `docs/reviews/2026-11-11-storage-closure.md` for exact commands and limits.


### Machine: guest-media · Compatible durable media

- **States:** `prepared`, `writing`, `stored`, `refused`
- **Initial:** `prepared`
- **Terminal:** `stored`
- **Subject:** one bounded guest media batch
- **Encoding:** tagged `nook.media.bytes.v1` ArrayBuffer plus MIME; legacy Blob values remain valid
- **Authority:** `app/src/lib/guest-blobs.ts` `putGuestBlobs` and IndexedDB commit

| State | Meaning | Entered when | Permits |
| --- | --- | --- | --- |
| `prepared` | Input Blobs await byte conversion | Validated import or ingest | Convert before opening a transaction |
| `writing` | All exact byte records are prepared | One readwrite transaction starts | Queue every record synchronously |
| `stored` | Entire batch committed | Transaction completes | Read, preview, export, delete |
| `refused` | Preparation or write failed | Read rejection, quota, abort, or storage error | Report failure and retry; no success cache |

#### Transitions

| From | Event | Guard | To | Effects | Evidence |
| --- | --- | --- | --- | --- | --- |
| `prepared` | prepare | All Blob reads succeed | `writing` | Open one transaction, put tagged records | `app/src/lib/guest-blobs.ts` |
| `prepared` | read-error | Any byte read rejects | `refused` | Leave all prior records unchanged | `app/src/__tests__/media-storage.test.ts` |
| `writing` | commit | Every queued write succeeds | `stored` | Resolve only on complete | `app/src/lib/guest-blobs.ts` |
| `writing` | abort | Any write or transaction fails | `refused` | Roll back the complete batch and close | `app/src/__tests__/media-storage.test.ts` |
| `refused` | retry | User repeats valid import | `prepared` | Prepare again; no false-success cache | `app/e2e/guest.e2e.ts` |

#### Invariants

| ID | Invariant | Enforced by | Evidence |
| --- | --- | --- | --- |
| INV-15 | Valid media preserves exact bytes/MIME without requiring Blob structured-clone storage | Prepare ArrayBuffers; read tagged records and legacy Blobs | `app/src/__tests__/media-storage.test.ts`; `app/e2e/guest.e2e.ts` |
| INV-16 | A batch write either commits all records or leaves old bytes intact | Preparation before transaction; synchronous queue; abort on failure | `app/src/lib/guest-blobs.ts` |

No timer or automatic retry. Independent writers use IndexedDB transaction
serialization; reads resolve after commit. IDs belong to the importing operation.
Card metadata remains a separate authority, so interruption can leave unreferenced
media. No destructive cleanup or legacy conversion is added. The 128 MB portable
file, 50-card, and per-media limits still bound accepted imports. Sequential byte
preparation avoids parallel conversion peaks and keeps no permanent byte cache.

F-10 is E1: the existing media import/reload/export and rollback/retry cases fail
on baseline WebKit both in Linux CI and locally. A unit boundary that rejects raw
Blob writes also fails before the fix. Firefox's separate CI failure showed
`opened 50 cards` with no concurrent card; the corrected file-read barrier proves
the extra card is saved before releasing import, preserving its final 49/1 and
strengthening export assertions to compare its ID and entire record. See `docs/reviews/2026-11-11-storage-closure.md` for commands,
results, and rollback rules. Linux CI remains the Firefox execution gate.


### Machine: editor-focus · Opening note editor

- **States:** `pending-frame`, `active`, `closed`
- **Initial:** `pending-frame`
- **Terminal:** `closed`
- **Authority:** DOM `document.activeElement`; the editor opening effect

#### Transitions

| From | Event | Guard | To | Effects | Evidence |
| --- | --- | --- | --- | --- | --- |
| `pending-frame` | opening frame | Mounted | `active` | Keep focus inside panel; otherwise focus initial title/body or panel fallback | `app/src/components/notes/NoteEditorModal.tsx`; `app/e2e/guest.e2e.ts` |
| `pending-frame` | unmount | Always | `closed` | Cancel opening frame | `app/src/components/notes/NoteEditorModal.tsx` |
| `active` | Done | Save acknowledged | `closed` | Close; preserve committed input | `app/e2e/guest.e2e.ts` |

#### Invariants

| ID | Invariant | Enforced by | Evidence |
| --- | --- | --- | --- |
| INV-17 | Opening autofocus does not redirect input from a field already selected inside the editor | Panel containment check at frame execution | `app/e2e/guest.e2e.ts`: slow import rapid title entry survives autofocus, export, and reload |

No new timer, storage writer, migration, or export snapshot policy. F-11 is E1:
the original build fails under a controlled frame ordering before the fix.
The earlier broad accessible-name assertion matched body text and did not prove
a title update. See the dated evidence for journal, transaction, and export order.
