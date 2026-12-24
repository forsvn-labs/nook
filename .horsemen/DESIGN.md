---
name: "Nook"
description: "Base site tokens from app/src/styles/globals.css and fonts.css. Each board theme owns its own tokens in app/src/themes/<slug>/index.tsx."
colors:
  background: "#F6EFE2"
  foreground: "#2A2724"
  card: "#FBF6EC"
  primary: "#F7D774"
  accent: "#A3BFA0"
  muted-foreground: "#625A51"
  border: "#40392F"
typography:
  display:
    fontFamily: Fraunces
  body:
    fontFamily: Be Vietnam Pro
  mono:
    fontFamily: Source Code Pro
  theme-rounded:
    fontFamily: Baloo 2
  theme-friendly:
    fontFamily: Nunito
  theme-handwritten:
    fontFamily: Patrick Hand
  theme-poster:
    fontFamily: Anton
  theme-serif:
    fontFamily: EB Garamond
  theme-mono:
    fontFamily: JetBrains Mono
rounded:
  sm: 6px
  md: 8px
  lg: 12px
  base: 14px
  xl: 18px
  2xl: 24px
  full: 9999px
spacing:
  card-image-max: 480px
---

# Nook design

Nook is a personal canvas. Its things can overlap, tilt and look different.
People decide where they belong. Start with [Taste](#taste-and-rationale) and the
[Doop frames](../design/directions/). See [the theme contract](../docs/themes.md)
for implementation and checks.

## Overview

Two layers. The site (home page, dialogs outside a board) uses the warm base
tokens above. Each board uses one of eight themes. A theme changes the look of
the canvas, cards and controls. It never moves or edits cards.

## Colors

Base site: warm cream background, warm ink text, soft yellow primary and muted
green accent. Each theme supplies opaque `#rrggbb` colors for canvas, panel,
ink, action and eight note colors. See [Boards](#boards).

## Typography

Base site: Fraunces display, Be Vietnam Pro body and Source Code Pro for code.
Themes add Baloo 2, Nunito, Patrick Hand, Anton, EB Garamond and JetBrains
Mono. All fonts are local, render Vietnamese without fallback letters, and ship with OFL notices.

## Layout

At 1440 × 900, the mark sits at top left, Search and the palette at top right,
Add at bottom center, file actions and zoom at the edges. At 390 × 844, use a
compact dock and an Add sheet. Board coordinates never change with the theme.

## Components

Typed cards (note, link, image, video, audio, file, color, code, checklist),
spaces, the note editor, the command palette and the theme picker. Themes can
wrap card content (`skins`) and controls (`chrome`), but keep the supplied
buttons, labels, keyboard behavior and focus indicators.

## Do's and Don'ts

- Do let each saved thing look like itself. Do keep text at WCAG AA contrast.
- Do keep sound off until the person turns it on, and respect reduced motion.
- Don't move cards, start playback or advance the board on a timer.
- Don't load remote fonts or artwork.

## Boards

| Theme                                                    | Surface                                                | Controls and type                              | Signature                                                 |
| -------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------- | --------------------------------------------------------- |
| [01 Fridge Door](../app/src/themes/fridge-door/)         | Mint `#C9EFE6`, panel `#FFFEFB`, ink `#182D44`         | Blue `#2255F1`, Patrick Hand and Nunito        | Magnets and tape on a fridge                              |
| [02 Sticker Bomb](../app/src/themes/sticker-bomb/)       | Periwinkle `#A3AEFF`, white panel, ink `#161326`       | Lime `#DDFF38`, Be Vietnam Pro                 | Die-cut stickers, 180 ms bounce                           |
| [03 Scrapbook Zine](../app/src/themes/scrapbook-zine/)   | Paper `#F3F0E6`, panel `#FFFEF6`, ink `#151516`        | Black `#151516`, Anton and Be Vietnam Pro      | Cut-and-paste pages, 180 ms fade                          |
| [04 Salon Wall](../app/src/themes/salon-wall/)           | Green wall `#123C31`, panel `#16372F`, cream `#FFF1D5` | Gold `#F4CB82`, EB Garamond and Be Vietnam Pro | Framed pictures on a dark wall                            |
| [05 Neo-Brutal Pop](../app/src/themes/neo-brutal-pop/)   | Paper `#FFFDF6`, ink `#111115`                         | Lime `#C2FF35`, Be Vietnam Pro                 | Hard outlines and offset shadows, 140 ms fade             |
| [06 Squishy Toy Box](../app/src/themes/squishy-toy-box/) | Lilac foam `#EDEAFA`, taro `#352347`, milk `#FFFDF6`   | Citrus `#FF944B`, Baloo 2 and Nunito           | Smiling arch, rounded edges, one 320 ms squash and bounce |
| [07 Night Pond](../app/src/themes/night-pond/)           | Deep water `#061923`, mist `#F4FFF5`, panel `#103341`  | Mint `#ACFFCE`, Baloo 2 and Be Vietnam Pro     | Frog, pads, colored light and one 380 ms ripple           |
| [08 Desktop OS](../app/src/themes/desktop-os/)           | Sky `#94D6FF`, panel `#FFFDF9`, ink `#282544`          | Yellow `#FFDA50`, Nunito                       | Cards as windows on a desktop, 260 ms bounce              |

**Follow system** selects 06 in light mode and 07 in dark mode. A board can pin
any theme. The theme folder owns the exact values.

### Theme decisions (2026-12-14)

Hung delegated these six choices. Each keeps the live build, which uses the
shared, tested controls and follows the taste rules.

- Fridge Door: the shared Add bar, not a top-right Add button.
- Scrapbook Zine: the shared file-type marks and the provider's own video controls.
- Salon Wall: overlapping cards may cover museum labels. People choose placement.
- Neo-Brutal Pop: the hex label sits on a paper backing. Phones use Nook's buttons, not share-sheet steps.
- Desktop OS: shared file buttons. Windows open without sound or animation.
- Sticker Bomb: swatch labels sit on a white backing. The mascot stays on the drop screen.

### Direction contract

**Thesis.** Let each saved thing look like itself, even in a crowded corner.

**World.** Each theme has a distinct host world and a recognizable landing.
Squishy uses soft molded keys and warm candy colors. Pond uses pools of light
on dark water.

**Story.** Drop, paste or add. Recognize the saved item. Open it over the canvas.
Search brings a distant item back into view.

**Form.** `seed: none (pinned)`. All eight directions were approved on the
[Nook canvas](BINARY.md#nook) on 2026-12-13.

**Finish.** Compare the actual empty, messy, drop, open and phone states with
their frames. Verify motion, contrast, keyboard use and saved data.

## Versions

| Version          | Surface     | Status     | Evidence                                                       |
| ---------------- | ----------- | ---------- | -------------------------------------------------------------- |
| Eight themes     | Board       | production | [PR #54](https://github.com/forsvn-labs/nook/pull/54)          |
| Warm base tokens | Site        | production | [Design home #34](https://github.com/forsvn-labs/nook/pull/34) |
| `og-image.jpg`   | Social card | production | [Tool](../app/tools/make-social.ts)                            |
| Tangerine icon   | Icons       | production | [PR #68](https://github.com/forsvn-labs/nook/pull/68)          |

## Surface map

| Surface     | Source                       | Notes                                                                                             |
| ----------- | ---------------------------- | ------------------------------------------------------------------------------------------------- |
| Board       | `app/src/themes/`            | Registry, picker and per-board preference                                                         |
| Site        | `app/src/styles/globals.css` | Home page and dialogs outside a board                                                             |
| Social card | `app/tools/make-social.ts`   | Draws real cards from the default theme. Run it again when the default theme or logo changes      |
| Icons       | `app/tools/make-icons.ts`    | Draws the "App icon" of each [Brand frame](../design/directions/). The tangerine is the site logo |

## Taste and rationale

### Nook taste

A corner of the web that looks like the person who filled it. Fun, personal,
messy. A cat picture can sit on a shopping list, next to a song and a ferry
ticket. The person, not a template, makes the arrangement.

#### Make the things recognizable

- Lead with the picture, words, sound or color. Hide tools until needed.
- A little tilt, overlap, squish or glow is welcome. Keep the text readable.
- Give an empty board one specific invitation. No tour or countdown.
- Let people switch the look without moving a thing.

#### Keep the person in control

- Never advance the board, start playback or move an item on a timer.
- No streaks, guilt, pressure or rewards for coming back.
- Sound starts off. Respect reduced motion. Stop once a drop has landed.
- Use WCAG AA text contrast and visible keyboard focus. Every typeface must
  render Vietnamese without borrowing letters from another font.
- Say what happened, what is safe and what to do next. “Your note is still
  here. Try saving again.” Keep capacity limits plain.

[Approved directions](../design/directions/) · [Board design](DESIGN.md)
