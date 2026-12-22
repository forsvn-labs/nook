# Board themes

The reference is [Nook on Doop](https://doop.design/c/qIBxSW5sOx).
Use the [exported frames](../design/directions/) and each direction's notes. The
shared implementation is in `app/src/themes/`.

## Add a theme

1. Create `app/src/themes/<slug>/index.tsx`. Import `./style.css` there if
   needed. Use [Night Pond](../app/src/themes/night-pond/index.tsx) as an example.
2. Export one `default` object that `satisfies BoardTheme` from
   [contract.ts](../app/src/themes/contract.ts). Use a permanent lowercase,
   hyphenated `id` equal to the folder name, a human `name` and
   `mode: "light" | "dark"`. The browser tests discover each theme by folder.
3. Add one line to [registry.ts](../app/src/themes/registry.ts):

   ```ts
   export { default as myTheme } from "./my-theme";
   ```

The picker sorts the exports. It draws samples from the same `Mark`,
`Background`, `Poster`, colors and fonts as the board. Keep styles inside
`[data-theme="my-theme"]`, including the sample. Prefix keyframes and SVG IDs.
Reuse bundled Google Fonts. A new face can live inside the theme folder with
its OFL and a relative `@font-face` URL. No remote fonts or artwork.

## Contract

- `tokens` supplies opaque `#rrggbb` colors, display/body/mono families, corner
  radius and elevation. `variables()` applies them at the root so portals
  inherit them. Use `ink` and `secondary` on canvas, panel, muted and all eight
  note colors. Pair action and error with their own inks. Check extra pairs too.
- `Mark` is sized to `1em`. `Background` is optional, decorative and ignores
  pointer input. `Poster` draws local cover art for links without media.
  `empty` supplies the invitation and main action. `drop` describes landing.
- `skins` optionally wraps the content of `video`, `link`, `image`, `gif`,
  `short`, `rich`, `post`, `song`, `file`, `color`, `code`, `map`, `checklist`
  or `voice`. Each receives `{ note, item, children }`. Render `children` once
  to keep the media and interactions. Omitted entries use the shared preview.
  Style `[data-item="song"]` etc. Do not move or size `.canvas-card-shell`.
- Each text note has `data-item` (`rich`, `short` or `checklist`), `data-color`
  and `data-variant` (0 to 3, from the note ID). Give each variant its own
  object. The variant never changes for a note.
- The card tools and resize handles sit outside `.sticky-note`. Do not style the
  last child of a note as a footer: it is the note's text.
- A selected card must sit straight. Tilt with `transform` or `rotate`, not
  both on one element. `theme-shell.e2e.ts` checks this and the note text.
- A dot grid uses `--grid-x`, `--grid-y` and `--grid-scale` to follow the camera.
- Run `bun tools/make-icons.ts` to draw `public/icon-<slug>.png` from the theme's
  Brand frame. A unit test fails if it is missing.
- `chrome` optionally wraps `add`, `search`, `zoom` and `board`. Keep the
  supplied buttons, labels, keyboard behavior and focus indicators.
- `motion` sets landing (`bounce`, `ripple`, `fade`), lift in px and timings in
  ms. Use `prefers-reduced-motion: no-preference` for movement. Optional `sound`
  receives `pickup`, `land` or `delete` and an AudioContext only after opt-in.
  Sound is off in a new tab.

## Persistence and limits

An unpinned board follows the system: Squishy Toy Box in light mode, Night Pond in
dark mode. On the first board visit in a browser, the picker opens once.
Picking pins that board. Closing keeps the system pair. The browser key
`nook.theme.asked` records that the visitor was asked. Automated browsers set it
first; `themes.e2e.ts` covers the first visit. The browser key `nook.theme.<boardId>` holds an explicit choice.
Unknown IDs use the system pair. Version 1 exports may include `board.themeId`.
Importing into an empty board adopts an included ID after card commit. Appending
or importing a file without an ID keeps the destination choice. Themes never
write card geometry, content, groups or media. Preferences do not sync to a server.

The seven stored kinds stay the same. [items.ts](../app/src/themes/items.ts)
derives preview variants from saved MIME types, URLs and note content. Links
use available metadata and illustrated covers, not live service thumbnails.
Embedded video loads on request. Audio clips up to two minutes can show a
decoded waveform. PDF.js renders the first page on demand; if decoding fails,
the browser preview remains available.

## Verify from `app/`

```sh
bun install --frozen-lockfile
bun run typecheck
bun run lint
bun test src/__tests__/board-themes.test.ts src/__tests__/theme-properties.test.ts src/__tests__/editor-content.test.ts
bun run build
bun run test:model
bun tools/replay-model.ts
CI=true NOOK_TEST_OUTPUT=/tmp/nook-themes-e2e/run bun run test:e2e -- e2e/themes.e2e.ts --project=desktop --project=mobile --workers=2
```

Check all 14 previews at 1440 and 390 px, empty, drop, open, picker, mobile
add, system changes and reload. Exported content and positions must match.
Text must reach 4.5:1. Chrome checks Vietnamese glyphs against the actual
bundled families. Reduced motion suppresses bounce, wobble and ripple. Turning
motion back on must not replay old drops. The desktop drag test captures the
bounce and ripple 100 ms after release.
Below 55% zoom, remove shadows, glows and filters. The 200-card fixture seeds
legacy browser data directly to check deferred rendering beyond the normal
50-card capacity. Keep browser artifacts out of Git.

### Tear regressions

The unit job uses seed `20261213` for 24 generated boards plus the empty,
50-, 51- and 300-card cases. It cycles every registered theme and checks
the serialized cards, group membership, viewport and media. Each file is
parsed in full. Guest import checks the skipped count and materializes
larger files in batches of 50, with fresh IDs. Each theme also runs all
declared text/surface pairs as explicit examples.

The `browser-model` job runs two 18-step trials with seed `20261213` in
Chromium. A Tear local host opens a fresh Playwright context for each
trial, with native browser clocks and BroadcastChannel. Actions run in
random order subject to prerequisites. Each trial covers every action
and ends with a reload. The model compares rendered geometry with
IndexedDB and checks the exact changes allowed after each operation. Two
tabs edit different cards on the same origin. Undo and redo apply to rich
text; the canvas offers an undo for deletion. To explore longer sequences,
run `bunx tear test e2e/canvas.tear.ts --seed 37 --runs 4 --max-steps 32 --jobs 1`.

The `browser-model-pins` job replays every saved token and rejects stale
cases. CI prints the first failing browser token. Shrink it locally with
`bunx tear test e2e/canvas.tear.ts --shrink TOKEN` so the 60-second job
budget cannot cut off the failure report. Replay a saved browser case with
`bunx tear test e2e/canvas.tear.ts --replay TOKEN` using
[tear.pins.json](../app/tear.pins.json). For properties, use
`PBT_REPLAY=TOKEN bun test src/__tests__/FILE.test.ts -t 'NAME$'`.
Keep the token beside the minimal `.example` and pin new browser failures
with `bunx tear pin e2e/canvas.tear.ts TOKEN --id NAME --runner bun`.
