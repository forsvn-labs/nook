# Nook changelog

## Unreleased

- Canvas: click to select, double-click to open, resize from every side, undo and redo, `Alt`-drag to copy, and [hotkeys](.horsemen/FEATURES.md#hotkeys). Zoom keeps the point under the pointer.
- Themes: four text-note objects per theme, with styled titles, lists, checks and quotes inside the cards.
- Icons: the Squishy Toy Box tangerine replaces the arch on the site, in the tab and in the installed app. An open board shows its theme's icon.
- Fixes: cards no longer jump or reorder on hover and drop, hidden card tools no longer take clicks, and toasts no longer cover the selection bar.

## 2026-12-29 — Markdown and Mermaid

[Paste Markdown](.horsemen/FEATURES.md#paste-markdown-and-edit-diagrams) into notes or onto the board. Edit table cells and Mermaid diagrams. Markdown downloads keep the diagram source. [PR #106](https://github.com/forsvn-labs/nook/pull/106).

## 2026-12-14 — Eight board themes

Boards can use eight themes: Fridge Door, Sticker Bomb, Scrapbook Zine, Salon
Wall, Neo-Brutal Pop, Squishy Toy Box, Night Pond and Desktop OS. New visitors
pick one on their first board visit and can [change it any time](.horsemen/FEATURES.md#themes).
A merge to `main` now deploys production through Cloudflare Workers Builds.
[Themes #39](https://github.com/forsvn-labs/nook/pull/39) · [First-visit picker #54](https://github.com/forsvn-labs/nook/pull/54) · [Sticker Bomb #49](https://github.com/forsvn-labs/nook/pull/49).

## 2026-12-01 — Faster guest board startup

The guest board now requests its 15 required scripts alongside its entry script.
In a cold mobile simulation, the first pasted card appeared 142 ms sooner. Both
public hosts fetched each script once and restored the pasted card after reload.
[PR #31](https://github.com/forsvn-labs/nook/pull/31) · [Benchmark and release checks](docs/reviews/2026-12-01-guest-startup.md#release).

## 2026-11-11 — Cross-browser media and title editing

- Media storage preserves bytes and MIME types in WebKit while retaining legacy files.
- Opening the editor no longer moves focus away from a title selected for typing.
- Released [PR #18](https://github.com/forsvn-labs/nook/pull/18), merge `0932e83`,
  as Worker `191f0b31-ac86-4492-9680-4b86159df0b3` at 100% traffic.
- Linux CI: 257 unit tests and 103 browser passes, nine existing skips. Both live
  hosts pass eight targeted Chrome/WebKit media and title tests.
  [Release evidence and limits](docs/reviews/2026-11-11-storage-closure.md#pr-18-release).
- Free guest-only service remains unchanged. Real providers and automatic builds
  remain external limits; physical-device testing is deferred.

## 2026-11-11 — Card recovery and voluntary support

- Card updates use transactional browser storage. Editor input has a recovery journal.
- Legacy data stays intact. Old-tab edits need export before reload; do not clear site data.
- The home page links to optional GitHub Sponsors support. Nook remains free.
- Released [PR #16](https://github.com/forsvn-labs/nook/pull/16), merge `34ff748`,
  as Worker `f6aba290-64f5-4e43-9d85-bc61b14bbe1e` at 100% traffic.
  Two-tab preservation, immediate editor reload, media import/export, and both
  public hosts passed live checks. [Evidence and limits](docs/reviews/2026-11-11-storage-closure.md#release).
- Production stays guest-only. Real provider login and backend scheduling remain unverified.

## 2026-11-11 — Reliable guest media boards

- Media imports use one storage transaction and roll back failed batches.
- Imports handle capacity changes, cancellation, and duplicate requests.
- Board exports reject missing original media and omit backend storage IDs.
- Released through [PR #14](https://github.com/forsvn-labs/nook/pull/14), merge
  `3a18dfe`, Worker `a350dd5d-0d84-415b-9cec-ee355f8df0ba`. Live media
  checks and 61 file/route comparisons per hostname passed.
  [Evidence and limits](docs/reviews/2026-11-11-media-integrity.md#release).
- The optional automatic build remains unresolved; production stays guest-only.

## 2026-11-09 — Vietnamese fonts and card footer

- Replaced the body and code faces with Be Vietnam Pro and Source Code Pro.
  Fraunces stays as the display face. All three have full Vietnamese coverage.
- Fixed the card `rich HTML` / `copy CSV` chips overlapping the timestamp on
  short cards. The chip row now appears only when it fits.
- Released through [PR #13](https://github.com/forsvn-labs/nook/pull/13),
  squash commit `0163147`, Worker version
  `2c753695-081e-4ea1-8ca4-bc51560d45eb`. Verified at
  [nook.forsvn.com](https://nook.forsvn.com). [Release evidence](docs/reviews/2026-11-09-fonts-and-card-footer.md).
- The manual deploy succeeded. The optional automatic Workers Build still
  fails and stays with the authorized build owner.

## 2026-11-09 — Canvas interaction and design fixes

- Follow-up [PR #11](https://github.com/forsvn-labs/nook/pull/11): notes open on click or tap; double-click edits the existing note instead of creating another. Live edit/save/reload verified.

- Pasted cards find free space, including rapid pastes before the screen updates.
- Dragged cards stay under the pointer; edge dragging pans the view.
- Resize controls work with pointer and keyboard, with Escape to cancel.
- Selection supports keyboard movement, bulk delete, and undo.
- Fixed brand fonts, card tools, toolbar spacing, and the bulk color picker.
- Released through [PR #9](https://github.com/forsvn-labs/nook/pull/9) and verified at [nook.forsvn.com](https://nook.forsvn.com). [Release evidence](docs/reviews/2026-11-09.md).

## 2026-10-23

- Shipped [PR #6](https://github.com/forsvn-labs/nook/pull/6), merge
  `a0c1166`, to [nook.forsvn.com](https://nook.forsvn.com), Worker
  `d5afc931-6f36-478e-bc2c-65f232d62b63`. Preserves drafts, rejects malformed
  boards, closes HTML/PDF preview bypasses, and fixes cancellation,
  metadata, image activation, and mapped-IP guards. CI and read-only live
  checks pass. [PROGRESS.md](.horsemen/PROGRESS.md) owns remaining limits.

## 2026-10-08

- Cut the custom domain over to the static Worker, version `bb921062`.
  SPA routes and immutable asset headers were verified. Vercel was retained
  as rollback. Production remained guest-only.
  [Cutover commit](https://github.com/forsvn-labs/nook/commit/5fbf879).

## 2026-09-19

- Shipped instant pan/zoom, draggable cards and spaces, and portable
  `.nook.json` boards through [PR #3](https://github.com/forsvn-labs/nook/pull/3),
  source `27046d4`.

## 2026-09-18

- Restored the guest pasteboard at the public hostname on Vercel.
  No Convex backend or live share links were enabled.
  [PR #2](https://github.com/forsvn-labs/nook/pull/2).

## 2026-09-17

- Established the free spatial pasteboard, typed cards, copy/save,
  search, multiple boards, themes, and browser-local guest storage.
  Retired paid plans, goals, connections, and desktop upgrade claims.
  [PR #1](https://github.com/forsvn-labs/nook/pull/1). Earlier source changes remain in Git history.
