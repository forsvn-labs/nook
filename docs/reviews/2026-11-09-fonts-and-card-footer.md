# Font pairing and card footer review

Date: 2026-11-09
Scope: guest canvas font stack and the note-card footer rendering bug.
Result: local checks pass; live release is not claimed.

## Font pairing

### fontzz audit

I inspected all 36 families published at
[fontzz.vercel.app](https://fontzz.vercel.app/). Each preview file and each
download archive contains 285 glyphs. None contains the Vietnamese set.

Evidence: `fonttools` read the cmap of every family. All 36 missed at least
these characters: `ũ ư ẩ ắ ệ ỉ ị ổ ớ ở ợ ứ`.

The app therefore cannot supply a Vietnamese-safe pairing. Its own files are
not embedded, because a per-glyph fallback would mix two typefaces inside one
word.

### Pairing used

The app's catalog describes the same roles Nook already uses: a text serif for
display and a humanist sans for body, plus a mono for code. Nook keeps the
display face it already ships and replaces the two faces that failed the
Vietnamese gate.

| Role | Face | Source | Coverage |
| --- | --- | --- | --- |
| Display | Fraunces | Existing brand face | Existing `vietnamese` subset plus `latin-ext` |
| Body | Be Vietnam Pro 400/500/600/700 | Google Fonts, SIL OFL 1.1 | 418 glyphs; full Vietnamese set |
| Mono | Source Code Pro 400 | Google Fonts / Adobe, SIL OFL 1.1 | 593 glyphs; full Vietnamese set |

All files are self-hosted in `app/src/fonts/` and mirrored in `brand/font/`.
`app/src/styles/fonts.css` registers them. The CSP still uses `font-src 'self'`.

## Card footer bug

### Reproduction

A 240x240 note with a full five-line preview and an `htmlAlt` value rendered
the `rich HTML` chip on top of the footer timestamp (`3d ago` in the local
fixture; the reported screenshot shows the same overlap).

### Cause

The preview column is a shrinking flex item (`min-h-0 flex-1`). Its children
were not clipped. The chip row needed about 30px more than the column had, so
it painted into the footer instead of being constrained by it.

### Fix

- The preview column now clips its children (`overflow-hidden`).
- A small `ResizeObserver` measures the title, preview, and column. The chip
  row renders only when the row fits. Short cards keep the five-line preview
  and hide the secondary chips; tall cards and short notes show the chips.
- The footer row is layered above the preview (`relative z-10`) as a second
  guard.

## Verification

Local commands, all from `app/`:

```sh
bun run typecheck
bun run lint
bun test --preload ./tools/preload-dom.mjs
bun run build
bun run test:e2e
```

Results on this branch:

- Typecheck: pass.
- Lint: pass.
- Unit/integration: 227 pass, 0 fail.
- Production build: pass.
- Browser cases: 62 pass, 8 skipped (desktop Chrome and Pixel 7 emulation).

New browser cases:

- `Vietnamese diacritics render with bundled fonts, not a system fallback`
  asks Chrome which platform font drew each glyph (CDP
  `CSS.getPlatformFontsForNode`). A missing glyph would show a fallback such
  as Times; every probe reports only Be Vietnam Pro, Source Code Pro, or
  Fraunces.
- `card meta actions stay clear of the footer on short cards` checks 240px and
  330px cards with long and short previews, with one and two chips.

## Limits

- Chrome and Pixel 7 emulation only. Physical iOS/Android devices, Safari, and
  Firefox remain unverified.
- The visual check used a local fixture. No production deployment or live
  verification is claimed.
- Fraunces and Source Code Pro are bundled as normal style only, matching the
  previous setup; italics use browser synthesis.
