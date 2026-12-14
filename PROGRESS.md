# Progress

## 2026-12-14

**Shipped:**
- Eight [board themes](docs/themes.md). New visitors pick one on their first board visit.
- Cloudflare Workers Builds builds from `app/`. A merge to `main` deploys production; other branches get preview versions.

**For people:** Not recorded

**Next:** Next action: The authorized owners run real sign-in checks.

### Shipping

- Real signed-in use: email delivery, Google OAuth, and cross-device sync need an authorized Convex backend and provider setup. Blocked by Hung.

### Next

- Device checks: deferred by Hung. Physical devices, physical Safari, and native screen readers are not tested.

### Backlog

- Collaboration or complete offline behavior. Needs a product decision by Hung.

**Blocked:** Unknown

**Proof:** [board themes](docs/themes.md) · [PR #54](https://github.com/forsvn-labs/nook/pull/54) · Not recorded

## 2026-12-04

**Shipped:** Design home: DESIGN.md tokens, DESIGN.md#taste-and-rationale (from `brand/BRAND.md` and `brand/DESIGN.md`), designs on the Doop canvas.

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** Not recorded

## 2026-12-01

**Shipped:** The guest board starts faster. The first pasted card appears 142 ms sooner in a cold mobile test.

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** [PR #31](https://github.com/forsvn-labs/nook/pull/31)

## 2026-11-11

**Shipped:**
- Media bytes and file types survive import, reload, and export in WebKit. Selecting the title keeps typing there.
- A disposable local Convex backend passes real magic-link, session, concurrency, upload, and scheduler checks.
- Cards from two tabs survive reload. An editor reload recovers the latest change. The optional support link is live.
- Media imports save as one batch. A missing original file stops a board download.

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** [PR #18](https://github.com/forsvn-labs/nook/pull/18) · [PR #18](https://github.com/forsvn-labs/nook/pull/18) · [PR #16](https://github.com/forsvn-labs/nook/pull/16) · [PR #14](https://github.com/forsvn-labs/nook/pull/14)

## 2026-11-09

**Shipped:**
- Vietnamese text renders in one face. Card chips no longer cover the timestamp.
- A click or tap opens the existing note. Double-click no longer makes a blank card.
- People can paste into free space, drag, resize, select with the keyboard, and undo.

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** [PR #13](https://github.com/forsvn-labs/nook/pull/13) · [PR #11](https://github.com/forsvn-labs/nook/pull/11) · [PR #9](https://github.com/forsvn-labs/nook/pull/9)

## 2026-10-23

**Shipped:** People can collect cards and save portable boards in the guest app.

**For people:** Not recorded

**Next:** Not recorded

**Blocked:** Not recorded

**Proof:** [PR #6](https://github.com/forsvn-labs/nook/pull/6)
