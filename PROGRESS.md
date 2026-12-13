# Progress

Next action: The authorized owners run real sign-in checks and diagnose the optional automatic build.

## Shipping

- 2026-12-13: [Board themes](docs/themes.md) on `theme-engine`: Squishy Toy Box and Night Pond. Verify the remaining six [approved directions](design/directions/) against the same contract.
- Automatic builds: the optional Cloudflare Workers Builds integration fails. Blocked by the build owner; build-metadata access returned HTTP 403.
- Real signed-in use: email delivery, Google OAuth, and cross-device sync need an authorized Convex backend and provider setup. Blocked by Hung.

## Next

- Device checks: deferred by Hung. Physical devices, physical Safari, and native screen readers are not tested.

## Backlog

- Collaboration or complete offline behavior. Needs a product decision by Hung.

## Shipped

- 2026-12-04: Design home: DESIGN.md tokens, TASTE.md (from `brand/BRAND.md` and `brand/DESIGN.md`), designs on the Doop canvas.
- 2026-12-01: The guest board starts faster. The first pasted card appears 142 ms sooner in a cold mobile test. [PR #31](https://github.com/forsvn-labs/nook/pull/31)
- 2026-11-11: Media bytes and file types survive import, reload, and export in WebKit. Selecting the title keeps typing there. [PR #18](https://github.com/forsvn-labs/nook/pull/18)
- 2026-11-11: A disposable local Convex backend passes real magic-link, session, concurrency, upload, and scheduler checks. [PR #18](https://github.com/forsvn-labs/nook/pull/18)
- 2026-11-11: Cards from two tabs survive reload. An editor reload recovers the latest change. The optional support link is live. [PR #16](https://github.com/forsvn-labs/nook/pull/16)
- 2026-11-11: Media imports save as one batch. A missing original file stops a board download. [PR #14](https://github.com/forsvn-labs/nook/pull/14)
- 2026-11-09: Vietnamese text renders in one face. Card chips no longer cover the timestamp. [PR #13](https://github.com/forsvn-labs/nook/pull/13)
- 2026-11-09: A click or tap opens the existing note. Double-click no longer makes a blank card. [PR #11](https://github.com/forsvn-labs/nook/pull/11)
- 2026-11-09: People can paste into free space, drag, resize, select with the keyboard, and undo. [PR #9](https://github.com/forsvn-labs/nook/pull/9)
- 2026-10-23: People can collect cards and save portable boards in the guest app. [PR #6](https://github.com/forsvn-labs/nook/pull/6)
