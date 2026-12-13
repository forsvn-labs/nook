# Nook design

Nook is a personal canvas. Its things can overlap, tilt and look different.
People decide where they belong. Start with [Taste](TASTE.md) and the
[Doop frames](design/directions/). See [the theme contract](docs/themes.md)
for implementation and checks.

## Boards

| Theme                                                       | Surface                                              | Controls and type                                                  | Signature                                                 |
| ----------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------- |
| [06 Squishy Toy Box](design/directions/06-squishy-toy-box/) | Lilac foam `#EDEAFA`, taro `#352347`, milk `#FFFDF6` | Citrus `#FF944B`, Baloo 2 and Nunito                               | Smiling arch, rounded edges, one 320 ms squash and bounce |
| [07 Night Pond](design/directions/07-night-pond/)           | Deep water `#061923`, mist `#F4FFF5`, reed `#194450` | Mint `#ACFFCE`, firefly gold `#FFE299`, Baloo 2 and Be Vietnam Pro | Frog, pads, colored light and one 380 ms ripple           |

The system light and dark settings select 06 and 07 respectively. A board can
pin either. The theme folder owns the exact values. Use Source Code Pro for
code. Fonts are local Google Fonts with Vietnamese support and OFL notices.

### Direction contract

**Thesis.** Let each saved thing look like itself, even in a crowded corner.

**World.** Squishy uses soft molded keys and warm candy colors. Pond uses pools
of light on dark water. Each has a distinct host and a recognizable landing.

**Story.** Drop, paste or add. Recognize the saved item. Open it over the canvas.
Search brings a distant item back into view.

**First viewport.** At 1440 × 900, the mark sits at top left, Search and the
palette at top right. Add sits at bottom center, with file actions and zoom at
the edges. The empty view puts the host and an invitation in the middle. At
390 × 844, use a compact dock and an Add sheet. Preserve the board coordinates.

**Form.** `seed: none (pinned)` — “06 Squishy Toy Box” and “07 Night Pond”,
approved on the [Nook canvas](https://doop.design/c/qIBxSW5sOx).

**Finish.** Compare the actual empty, messy, drop, open and phone states with
their frames. Verify motion, contrast, keyboard use and saved data.

## Other surfaces

The site outside the canvas uses the base tokens in `app/src/styles/globals.css`
and `app/src/styles/fonts.css`: Fraunces display, Be Vietnam Pro body and Source
Code Pro. The [arch mark](app/src/components/shared/LogoMark.tsx) remains the
source for the PWA and site icons and [social cards](https://doop.design/c/qIBxSW5sOx?frame=bPED84mwUK).
