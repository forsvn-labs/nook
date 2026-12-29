# Progress

## 2026-12-29

**Shipped:** Markdown tables and Mermaid diagrams are live on both hosts ([#106](https://github.com/forsvn-labs/nook/pull/106)).

**For people:** Paste Markdown on the board or in a note. Edit table cells directly. Select **Show source** to change a diagram. The Markdown download keeps the source.

The follow-up to [#75](https://github.com/forsvn-labs/nook/pull/75) keeps Markdown files editable and preserves formatting around code blocks. [Import tests](../app/src/__tests__/note-markdown.test.ts) · [Card reload test](../app/e2e/guest.e2e.ts)

The dependency audit found five issues in `markdown-it` and one in `semver`. After the [lockfile update](../app/bun.lock) to `14.3.3` and `7.8.6`, `bun audit` found no issues in 330 packages. All 16 Markdown and Mermaid browser tests passed.

The [paste regression test](../app/e2e/guest.e2e.ts) checks that JavaScript template literals keep their backticks and spaces through reload and board export. The [Markdown instructions](FEATURES.md#paste-markdown-and-edit-diagrams) now distinguish board paste from editor paste.

**Next:** Drive sync is deferred. Storage still uses this browser and portable board files.

**Blocked:** The sign-in and GitHub Actions items from 2026-12-14 are resolved. One test of the CI runner timed out on macOS. All 39 CI script tests passed on Linux with the same seed, `1094174607`.

**Proof:** Verified paste, cell editing, reload and Markdown export on [Nook](https://nook.forsvn.com) and [Workers](https://nook.levinhhungg.workers.dev). [Try it](FEATURES.md#paste-markdown-and-edit-diagrams) · [Paste, edit and export](../app/e2e/guest.e2e.ts) · [Source preservation](../app/src/__tests__/note-markdown.test.ts)

## 2026-12-22

**Shipped:**

- The canvas works like Excalidraw: click selects, double-click or Enter opens, every card and drop space resizes from all sides, and undo covers all board changes ([#68](https://github.com/forsvn-labs/nook/pull/68)).
- [Hotkeys](FEATURES.md#hotkeys), with a list on `?`.
- Text notes have four objects per theme, and all eight themes style the inside of their cards.
- The approved tangerine is the site and app icon. The tab icon follows the board theme.
- Nook opens faster on slow connections. The first download of styles fell from 586 KB to 44 KB, because each theme loads only its own fonts and pictures ([#70](https://github.com/forsvn-labs/nook/pull/70)).
- Internal CI: a typical run takes about 67 s, down from about 100 s, and no job waits for a Mac ([#69](https://github.com/forsvn-labs/nook/pull/69)).

**For people:** The canvas works the way people know from Excalidraw and tldraw. In a slow 4G test, the board is ready in 2.0 s instead of 4.5 s.

**Next:** Share [nook.forsvn.com](https://nook.forsvn.com). Shared links show the tangerine and a real board.

**Blocked:** None. The sign-in and GitHub Actions items from 2026-12-14 are resolved.

**Proof:** [Canvas #68](https://github.com/forsvn-labs/nook/pull/68) · [Hotkeys #68](https://github.com/forsvn-labs/nook/pull/68) · [Cards #68](https://github.com/forsvn-labs/nook/pull/68) · [Icons #68](https://github.com/forsvn-labs/nook/pull/68) · [First load #70](https://github.com/forsvn-labs/nook/pull/70) · [CI #69](https://github.com/forsvn-labs/nook/pull/69) · [Try it](FEATURES.md#arrange-the-canvas) · [Try it](FEATURES.md#hotkeys) · [Try it](FEATURES.md#themes) · [Try it](FEATURES.md#themes) · [Try it](https://nook.forsvn.com)

## 2026-12-14

**Shipped:**

- Eight [board themes](../docs/themes.md) are live. New visitors pick one on their first board visit.
- Internal build: Cloudflare Workers Builds builds from `app/`. A merge to `main` deploys production; other branches get preview versions.
- Local CI: `bun run ci` from `app/` runs every review check in about 2.5 min.
- Internal CI: the repository is public, so GitHub review checks run without cost.
- Records maintenance: Horsemen v3 records (FEATURES, BINARY, design tokens).

**For people:** Visitors can [choose a board theme](FEATURES.md#themes) and change it any time with the palette button.

**Next:** Share [nook.forsvn.com](https://nook.forsvn.com) and watch weekly Worker requests in the Cloudflare dashboard. Portable board files cover moving between devices for now.

**Blocked:** None. Sign-in is resolved as deferred: on 2026-12-14 Hung delegated the choice, and Nook stays guest-only until people show they need sync. GitHub Actions minutes: resolved on 2026-12-14 by making the repository public, so review checks run free.

**Proof:** [Themes #54](https://github.com/forsvn-labs/nook/pull/54) · [Workers Builds root](ANATOMY.md#run) · [Local CI #55](https://github.com/forsvn-labs/nook/pull/55) · [Records](FEATURES.md) · [Public repository](https://github.com/forsvn-labs/nook) · [Try it](https://nook.forsvn.com)

### Next

- Device checks: deferred by Hung. Physical devices, physical Safari, and native screen readers are not tested.

### Backlog

- Sign-in and cross-device sync (deferred 2026-12-14). Start when 3 people ask for sync, or Cloudflare shows 500 or more weekly visits. It then needs a Convex production backend, a Google OAuth client, an email sender and a privacy notice. The code is in `app/convex/`.
- Collaboration or complete offline behavior. Needs a product decision by Hung.

## 2026-12-04

**Shipped:** Internal design home: [DESIGN.md](DESIGN.md) tokens and [taste](DESIGN.md#taste-and-rationale) (from `brand/BRAND.md` and `brand/DESIGN.md`), designs on the [Doop canvas](BINARY.md#nook).

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** [Design home #34](https://github.com/forsvn-labs/nook/pull/34)

## 2026-12-01

**Shipped:** The guest board starts faster. The first pasted card appears 142 ms sooner in a cold mobile test.

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** [PR #31](https://github.com/forsvn-labs/nook/pull/31) · [Try it](https://nook.forsvn.com)

## 2026-11-11

**Shipped:**

- Media bytes and file types survive import, reload, and export in WebKit. Selecting the title keeps typing there.
- Internal: a disposable local Convex backend passes real magic-link, session, concurrency, upload, and scheduler checks.
- Cards from two tabs survive reload. An editor reload recovers the latest change. The optional support link is live.
- Media imports save as one batch. A missing original file stops a board download.

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** [PR #18](https://github.com/forsvn-labs/nook/pull/18) · [PR #18](https://github.com/forsvn-labs/nook/pull/18) · [PR #16](https://github.com/forsvn-labs/nook/pull/16) · [PR #14](https://github.com/forsvn-labs/nook/pull/14) · [Try it](https://nook.forsvn.com) · [Try it](FEATURES.md#portable-boards) · [Try it](FEATURES.md#notes-with-rich-text)

## 2026-11-09

**Shipped:**

- Vietnamese text renders in one face. Card chips no longer cover the timestamp.
- A click or tap opens the existing note. Double-click no longer makes a blank card.
- People can paste into free space, drag, resize, select with the keyboard, and undo.

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** [PR #13](https://github.com/forsvn-labs/nook/pull/13) · [PR #11](https://github.com/forsvn-labs/nook/pull/11) · [PR #9](https://github.com/forsvn-labs/nook/pull/9) · [Try it](https://nook.forsvn.com) · [Try it](FEATURES.md#notes-with-rich-text) · [Try it](FEATURES.md#arrange-the-canvas)

## 2026-10-23

**Shipped:** People can collect cards and save portable boards in the guest app.

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** [PR #6](https://github.com/forsvn-labs/nook/pull/6) · [Try it](https://nook.forsvn.com)
