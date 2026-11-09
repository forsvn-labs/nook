# Design System: Nook

> AI-readable design system for Nook. Describes every visual rule an AI agent needs to generate on-brand UI, pages, and marketing materials across Light and Dark themes.
>
> **Archetype:** Caregiver (70%) + Everyperson (30%)
> **Visual metaphor:** Well-kept notebook on a wooden table in afternoon light
> **Typography:** Fraunces Medium (display) + Be Vietnam Pro (body) + Source Code Pro (code) — all free for commercial use (SIL OFL 1.1) with full Vietnamese diacritic coverage
> **Primary color:** Warm cream + warm ink monochrome + Soft Yellow (hue 95) primary + Dusty Pink (hue 20) secondary + Muted Green (hue 150) accent
> **Base radius:** 0.875rem (14px)
> **Themes:** Light (default), Dark
>
> Every token pair has been accessibility-audited against WCAG 2.1 AA. The full contrast audit is documented in §10.

---

## 1. Visual Theme & Atmosphere

Nook feels like a **well-kept notebook on a wooden table in afternoon light**. Cream paper you've written on a few times, stickers along the edge, a warm mug next to it, a window behind. It's the visual register of a children's picture book reprinted for adults — not childish, but childlike in the best way: generous, forgiving, curious. The interface is built from thick-bordered cards that look a little like index cards, pushpins that look a little like felt, and headlines set in a soft serif that feels hand-drawn even when it's rendered at 64px. Everything is solid, matte, and tactile. Nothing floats, glows, or blurs behind itself.

Density is deliberately low. Screens breathe. There are never more than three primary things visible at once on a marketing page, and product screens protect the user's attention with generous margins and clear zones between cards. Where competitors pack dashboards edge-to-edge with cool-grey chrome, Nook lays out a single warm surface and places a few things on it carefully. This resistance to density is itself a feature — it says *you have permission to take your time here.*

The material language is **matte paper with a hairline of warm ink around every surface**. Corners are generously rounded (12–16px at card scale, up to 24px on hero cards). Borders are thick and confident (1.5–2px, never hairline). Shadows are soft, short, and warmed toward ink rather than neutral grey. Translucency, frosted glass, and backdrop-blur are banned without exception — if a surface needs to read above another surface, it does so through border thickness, shadow, and color contrast, never optical blur.

The mood is: **cozy, earnest, unhurried, handmade.**

---

## 2. Color System

Nook uses **OKLCH as primary notation** with hex fallback. The palette is **warm-anchored** — ink around hue 60 (warm brown-black, not neutral grey), cream around hue 80 (yellow-warm, not cool white), with three supporting pastels (soft yellow hue 95, dusty pink hue 20, muted green hue 150) all held to chroma 0.08–0.13. This keeps the whole system in a single temperature zone: no cool greys, no neutral whites, no pure blacks, no saturated jewel tones.

The distinguishing commitment: **nothing in Nook is pure.** No pure white background, no pure black text, no pure hue accent. Every color has warmth threaded through it. This is what separates the system from its competitors — where Notion-class tools use neutral `#FFFFFF` / `#0F0F0F` / `#3B82F6` primary, Nook uses `#F6EFE2` / `#2A2724` / `#F7D774` primary. The cumulative effect across a whole interface is significant: the product feels like a warm room instead of a cool office.

### Three-Layer Token Architecture

Tokens follow W3C Design Tokens Community Group spec with strict one-directional references:

```
Primitive:   --yellow-400              = oklch(0.88 0.12 95)
    ↓
Semantic:    --primary                 = var(--yellow-400)
    ↓
Component:   button.primary.background = var(--primary)
```

**Rule:** Components consume semantic tokens only. Semantic tokens consume primitives only. Components never consume primitives directly.

**Pair convention:** Every surface semantic has a `-foreground` pair. Correct: `bg-primary text-primary-foreground`. Wrong: `bg-primary text-primary`.

### Primitive Layer

#### Warm Ink Neutral Scale (hue 60)

| Token | OKLCH | Hex | Usage |
|---|---|---|---|
| `--ink-50`  | `oklch(0.98 0.012 82)`  | `#FBF6EC` | Card/popover surface (light) |
| `--ink-100` | `oklch(0.955 0.018 82)` | `#F6EFE2` | Page background (light), cream surface |
| `--ink-200` | `oklch(0.92 0.015 82)`  | `#EDE4D2` | Muted surface (light), subtle fills |
| `--ink-300` | `oklch(0.85 0.013 70)`  | `#D9CBB1` | Hairline dividers on cream |
| `--ink-400` | `oklch(0.72 0.012 65)`  | `#B3A694` | Placeholder text, tertiary ink |
| `--ink-500` | `oklch(0.55 0.012 60)`  | `#7F766B` | Body secondary, icon default |
| `--ink-600` | `oklch(0.42 0.012 60)`  | `#605849` | Muted-foreground (dark), label weight |
| `--ink-700` | `oklch(0.32 0.01 60)`   | `#40392F` | Border (light), strong ink on cream |
| `--ink-800` | `oklch(0.24 0.012 60)`  | `#302B27` | Card/popover/input (dark) |
| `--ink-900` | `oklch(0.19 0.010 60)`  | `#252220` | Page background (dark) |
| `--ink-950` | `oklch(0.14 0.008 60)`  | `#1A1715` | Deepest ink, overlay scrim |

#### Brand Yellow Scale (hue 95) — primary action

| Token | OKLCH | Hex | Usage |
|---|---|---|---|
| `--yellow-50`  | `oklch(0.985 0.020 95)` | `#FDF8E4` | Primary tint wash, streak fill |
| `--yellow-100` | `oklch(0.965 0.045 95)` | `#FBEEC0` | Hover tint on light surface |
| `--yellow-200` | `oklch(0.945 0.075 95)` | `#FAE6A4` | Selected/active surface tint |
| `--yellow-300` | `oklch(0.915 0.100 95)` | `#F9DE8C` | Primary hover |
| `--yellow-400` | `oklch(0.88 0.12 95)`   | `#F7D774` | **Primary action — base** |
| `--yellow-500` | `oklch(0.83 0.135 95)`  | `#E8C45A` | Primary pressed |
| `--yellow-600` | `oklch(0.73 0.140 90)`  | `#C9A343` | Yellow-on-light strong |
| `--yellow-700` | `oklch(0.62 0.130 85)`  | `#A68532` | Yellow text on cream |
| `--yellow-800` | `oklch(0.50 0.110 80)`  | `#816524` | Deep ochre ink |
| `--yellow-900` | `oklch(0.38 0.085 75)`  | `#5E491B` | Darkest readable yellow |
| `--yellow-950` | `oklch(0.26 0.060 70)`  | `#3B2E12` | Near-black amber |

#### Brand Pink Scale (hue 20) — highlight / streak

| Token | OKLCH | Hex | Usage |
|---|---|---|---|
| `--pink-50`  | `oklch(0.98 0.012 20)` | `#FCF0EE` | Whisper tint |
| `--pink-100` | `oklch(0.95 0.025 20)` | `#F7DEDA` | Hover tint |
| `--pink-200` | `oklch(0.88 0.045 20)` | `#F0CAC3` | Surface tint |
| `--pink-300` | `oklch(0.80 0.065 20)` | `#E8B7B0` | **Secondary — base (light)** |
| `--pink-400` | `oklch(0.78 0.075 20)` | `#E0A9A1` | **Secondary — base (dark)** |
| `--pink-500` | `oklch(0.70 0.090 20)` | `#CE8F85` | Pink hover |
| `--pink-600` | `oklch(0.60 0.105 22)` | `#B37065` | Pink pressed |
| `--pink-700` | `oklch(0.48 0.105 24)` | `#8E5347` | Pink text on cream |
| `--pink-800` | `oklch(0.36 0.085 26)` | `#6A3B30` | Deep rose ink |
| `--pink-900` | `oklch(0.26 0.060 28)` | `#4A2820` | Darkest rose |
| `--pink-950` | `oklch(0.17 0.035 30)` | `#2D1812` | Near-black rose |

#### Brand Green Scale (hue 150) — success / progress

| Token | OKLCH | Hex | Usage |
|---|---|---|---|
| `--green-50`  | `oklch(0.975 0.012 150)` | `#ECF3EA` | Whisper tint |
| `--green-100` | `oklch(0.94 0.022 150)`  | `#DAE8D6` | Hover tint |
| `--green-200` | `oklch(0.86 0.038 150)`  | `#BFD3BB` | Surface tint |
| `--green-300` | `oklch(0.78 0.055 150)`  | `#A3BFA0` | **Accent — base (light)** |
| `--green-400` | `oklch(0.74 0.065 150)`  | `#94AE90` | **Accent — base (dark)** |
| `--green-500` | `oklch(0.66 0.075 150)`  | `#7C9679` | Accent hover |
| `--green-600` | `oklch(0.56 0.080 150)`  | `#5F7B5D` | Accent pressed |
| `--green-700` | `oklch(0.46 0.075 152)`  | `#4A6249` | Green text on cream |
| `--green-800` | `oklch(0.36 0.060 154)`  | `#374A38` | Deep moss ink |
| `--green-900` | `oklch(0.26 0.045 156)`  | `#263326` | Darkest moss |
| `--green-950` | `oklch(0.17 0.028 158)`  | `#161F17` | Near-black moss |

#### Brand Rust Scale (hue 28) — destructive

| Token | OKLCH | Hex | Usage |
|---|---|---|---|
| `--rust-50`  | `oklch(0.975 0.012 28)` | `#FBEFEC` | Destructive wash |
| `--rust-100` | `oklch(0.94 0.030 28)`  | `#F4D7CF` | Destructive hover tint |
| `--rust-200` | `oklch(0.86 0.060 28)`  | `#EAB4A6` | Destructive surface tint |
| `--rust-300` | `oklch(0.76 0.095 28)`  | `#DB8C78` | Destructive soft |
| `--rust-400` | `oklch(0.58 0.14 28)`   | `#B85042` | **Destructive — base (light)** |
| `--rust-500` | `oklch(0.56 0.15 28)`   | `#A84A3D` | **Destructive — base (dark)** |
| `--rust-600` | `oklch(0.50 0.135 28)`  | `#9E4236` | Destructive pressed |
| `--rust-700` | `oklch(0.42 0.115 28)`  | `#84362D` | Destructive text on cream |
| `--rust-800` | `oklch(0.32 0.090 28)`  | `#632922` | Deep rust ink |
| `--rust-900` | `oklch(0.22 0.065 30)`  | `#421B17` | Darkest rust |
| `--rust-950` | `oklch(0.14 0.040 30)`  | `#28110E` | Near-black rust |

#### Pushpin User-Content Colors (theme-invariant, 9 hues at matched chroma)

Pin color is user content, not brand chrome. All 9 held at matched perceptual weight — no "default favorite." Every pushpin MUST carry an `aria-label="Pushpin: {Name} — {generic color}"` for screen readers.

| Name | Hex | OKLCH | Use |
|---|---|---|---|
| Butter | `#F4D37A` | `oklch(0.88 0.10 95)` | Warm yellow — default |
| Coral | `#E8A99D` | `oklch(0.78 0.085 25)` | Warmer than Dusty Pink |
| Peach | `#EFBE91` | `oklch(0.82 0.080 55)` | Apricot-orange |
| Sage | `#A9C2A4` | `oklch(0.80 0.055 150)` | Light green |
| Sky | `#A9C3D2` | `oklch(0.82 0.055 220)` | Only cool hue — soft dusty blue |
| Lavender | `#BBB3D1` | `oklch(0.80 0.060 290)` | Quiet purple, held low |
| Rose | `#E5A6A6` | `oklch(0.78 0.075 0)` | Warmer pink than Dusty |
| Moss | `#8FA084` | `oklch(0.65 0.060 130)` | Deeper green variant |
| Clay | `#C69E82` | `oklch(0.72 0.055 45)` | Warm earth — terracotta |

**Colorblind-safe rendering:** On Light theme canvas, pins render with a **1.5px `var(--foreground)` ink stroke** so the graphical object has ≥3:1 contrast (several pin fills fail 3:1 on cream alone). An optional **a11y-mode** toggle in settings adds a 4px shape stamp inside each pin (●, ◆, ▲, ■, ★, ✚, ✖, ◐, ◑) to disambiguate the green/green, pink/pink, yellow/yellow pairs for colorblind users.

#### Semantic State Colors

Warning hue is held to **45° separation** from Soft Yellow (yellow at h=95 → warning at h=50) so urgency is never confused with a normal CTA.

| State | Name | OKLCH | Hex |
|---|---|---|---|
| Success | Muted Green (deeper) | `oklch(0.72 0.08 150)` | `#8DAF90` |
| Warning | Warm Ochre | `oklch(0.74 0.11 50)` | `#D49B5F` |
| Error/destructive | Warm Rust | `oklch(0.58 0.14 28)` light / `oklch(0.56 0.15 28)` dark | `#B85042` / `#A84A3D` |
| Info | Muted Slate Blue | `oklch(0.66 0.05 230)` | `#8FA3B2` |

#### Canvas Surface Colors

| Token | Light | Dark | Role |
|---|---|---|---|
| `--canvas-bg` | `oklch(0.93 0.014 82)` / `#EADFCB` | `oklch(0.17 0.009 60)` / `#1F1C1A` | Infinite canvas surface (slightly deeper than page bg so cards lift off it) |
| `--canvas-dot` | `oklch(0.55 0.012 60 / 0.24)` | `oklch(0.93 0.015 82 / 0.18)` | 1.5px dot grid, 32px spacing |

### Semantic Layer — Light Theme

| Token | Primitive | OKLCH | Hex | Role |
|---|---|---|---|---|
| `--background` | `--ink-100` | `oklch(0.955 0.018 82)` | `#F6EFE2` | Warm cream page background |
| `--foreground` | Warm Ink | `oklch(0.22 0.012 60)` | `#2A2724` | Primary ink text |
| `--card` | `--ink-50` | `oklch(0.98 0.012 82)` | `#FBF6EC` | Card surfaces |
| `--card-foreground` | Warm Ink | `oklch(0.22 0.012 60)` | `#2A2724` | Card text |
| `--popover` | `--ink-50` | `oklch(0.98 0.012 82)` | `#FBF6EC` | Popover, dropdown surfaces |
| `--popover-foreground` | Warm Ink | `oklch(0.22 0.012 60)` | `#2A2724` | Popover text |
| `--primary` | `--yellow-400` | `oklch(0.88 0.12 95)` | `#F7D774` | Primary action — Soft Yellow |
| `--primary-foreground` | Warm Ink | `oklch(0.22 0.012 60)` | `#2A2724` | Text on primary (yellow can't carry cream) |
| `--secondary` | `--pink-300` | `oklch(0.80 0.065 20)` | `#E8B7B0` | Dusty Pink highlight, streak |
| `--secondary-foreground` | Warm Ink | `oklch(0.22 0.012 60)` | `#2A2724` | Text on secondary |
| `--muted` | `--ink-200` | `oklch(0.92 0.015 82)` | `#EDE4D2` | Subtle backgrounds, disabled |
| `--muted-foreground` | — | `oklch(0.45 0.012 60)` | `#625A51` | Subdued text (5.3:1 against `--background`) |
| `--accent` | `--green-300` | `oklch(0.78 0.055 150)` | `#A3BFA0` | Muted Green progress/success |
| `--accent-foreground` | Warm Ink | `oklch(0.22 0.012 60)` | `#2A2724` | Text on accent |
| `--destructive` | `--rust-400` | `oklch(0.58 0.14 28)` | `#B85042` | Warm Rust error |
| `--destructive-foreground` | `--ink-50` | `oklch(0.98 0.012 82)` | `#FBF6EC` | Cream on rust |
| `--border` | `--ink-700` | `oklch(0.32 0.01 60)` | `#40392F` | Chunky 2px outline — the connective identity |
| `--input-border` | `--ink-700` | `oklch(0.32 0.01 60)` | `#40392F` | Functional input boundary — same as decorative in Light |
| `--input` | `--ink-50` | `oklch(0.98 0.012 82)` | `#FBF6EC` | Input surface |
| `--ring` | `--yellow-400` | `oklch(0.88 0.12 95)` | `#F7D774` | Brand-anchored focus ring (paired with ink halo — see Focus) |

### Semantic Layer — Dark Theme

Not an inversion. Warm Ink `--ink-900` base preserves the paper-not-pixel feel; card elevates to `--ink-800` so layering reads without shadow crutch; border band shifted to mid-scale for perceptual 3:1 parity.

| Token | Primitive | OKLCH | Hex | Role |
|---|---|---|---|---|
| `--background` | `--ink-900` | `oklch(0.19 0.010 60)` | `#252220` | Warm charcoal page |
| `--foreground` | — | `oklch(0.93 0.015 82)` | `#EFE6D4` | Warm cream text |
| `--card` | `--ink-800` | `oklch(0.24 0.012 60)` | `#302B27` | Elevated card |
| `--card-foreground` | — | `oklch(0.93 0.015 82)` | `#EFE6D4` | Cream on card |
| `--popover` | `--ink-800` | `oklch(0.24 0.012 60)` | `#302B27` | Popover surfaces |
| `--popover-foreground` | — | `oklch(0.93 0.015 82)` | `#EFE6D4` | Cream text |
| `--primary` | `--yellow-400` | `oklch(0.88 0.12 95)` | `#F7D774` | Soft Yellow holds identity across themes |
| `--primary-foreground` | `--ink-900` | `oklch(0.19 0.010 60)` | `#252220` | Warm charcoal on yellow |
| `--secondary` | `--pink-400` | `oklch(0.78 0.075 20)` | `#E0A9A1` | Dusty Pink — +0.01 chroma for dark legibility |
| `--secondary-foreground` | `--ink-900` | `oklch(0.19 0.010 60)` | `#252220` | Warm charcoal on pink |
| `--muted` | — | `oklch(0.28 0.012 60)` | `#3B352F` | Muted surface, disabled |
| `--muted-foreground` | — | `oklch(0.68 0.012 82)` | `#A89F8E` | Warm dim text |
| `--accent` | `--green-400` | `oklch(0.74 0.065 150)` | `#94AE90` | Muted Green — slightly deeper in dark |
| `--accent-foreground` | `--ink-900` | `oklch(0.19 0.010 60)` | `#252220` | Warm charcoal on green |
| `--destructive` | `--rust-500` | `oklch(0.56 0.15 28)` | `#A84A3D` | Warm Rust |
| `--destructive-foreground` | — | `oklch(0.93 0.015 82)` | `#EFE6D4` | Cream on rust |
| `--border` | — | `oklch(0.50 0.012 60)` | `#6C6258` | Warm hairline |
| `--input-border` | — | `oklch(0.55 0.012 60)` | `#776C61` | Functional input boundary — 3:1 against input surface |
| `--input` | `--ink-800` | `oklch(0.24 0.012 60)` | `#302B27` | Input surface |
| `--ring` | `--yellow-400` | `oklch(0.88 0.12 95)` | `#F7D774` | Focus ring — Soft Yellow holds |

### Surface & Material Language

Signature material: **matte paper on a wooden table.** No blur. No translucency. Elevation via (a) thick 2px border, (b) short warm-ink shadow offset down-right, (c) lightness offset for layered surfaces.

```css
/* Card — default */
--surface-paper:
  background: var(--card);
  border: 2px solid var(--border);
  border-radius: var(--radius);                /* 0.875rem / 14px */
  box-shadow: 0 2px 0 0 oklch(0.32 0.01 60 / 0.15);

/* Card — raised (hover state, modal) */
--surface-paper-raised:
  background: var(--card);
  border: 2px solid var(--border);
  border-radius: calc(var(--radius) + 0.25rem); /* 18px */
  box-shadow: 0 3px 0 0 oklch(0.32 0.01 60 / 0.22),
              0 6px 12px -4px oklch(0.32 0.01 60 / 0.10);

/* Sticky note — handled object, thinner border */
--surface-sticky-note:
  background: var(--card);
  border: 1.5px solid var(--border);
  border-radius: 0.375rem;                      /* 6px */
  box-shadow: 2px 2px 0 0 oklch(0.32 0.01 60 / 0.18);
  transform: rotate(calc(-0.5deg + var(--note-jitter))); /* ±1° per note */

/* NO backdrop-filter. NO rgba() translucency except the 85% modal scrim. NO saturate(). */
```

**Dark theme shadow adjustment:** Shadow color shifts to `oklch(0 0 0 / alpha)` with alpha `+0.10` (dark-mode shadows need more visibility; keep warm tinting out so they don't glow).

### Color Distribution: 60 / 30 / 10

| Proportion | Role | Light | Dark |
|---|---|---|---|
| **60%** | Background, canvas | Cream `#F6EFE2` + Canvas `#EADFCB` | Warm Charcoal `#252220` + Canvas `#1F1C1A` |
| **30%** | Cards, secondary, borders, muted text | Cream `#FBF6EC` + ink borders + muted-fg | Warm Charcoal `#302B27` + lifted borders + muted-fg |
| **10%** | Primary (yellow) + secondary (pink) + accent (green) | Split ~6% yellow / 2% pink / 2% green | Same split |

**Of the 10%:** Soft Yellow gets the bulk (CTA, focus ring, active selection). Dusty Pink appears on streak + gentle emphasis. Muted Green appears on success states + progress indicators. No single accent hue should ever exceed the others on a given screen.

### Color Rules

- **Monochrome warmth does the work; the three accents carry identity.** Backgrounds, borders, body text — all cream/ink. Yellow only on: primary action, focus ring, streak fill, one hero block per marketing page. Pink only on: streak indicator, gentle highlight, celebration moments. Green only on: success states, progress fills, completion ticks.
- **No gradients of any kind.** No radial, linear, conic, or background-clip text gradients. Flat fills only.
- **No pure white `#FFFFFF` or pure black `#000000` backgrounds.** The palette is warm; pure values break the material.
- **No color-tinted shadows.** Warm-ink alpha only (`oklch(0.32 0.01 60 / α)` in Light; near-achromatic dark alpha in Dark).
- **Warning hue must visually separate from Primary.** Warning h=50; Primary h=95. 45° minimum hue separation.
- **Elevation by border + lightness + shadow — not blur.** `backdrop-filter` forbidden everywhere except the 85%-alpha modal scrim.
- **2px borders default.** Every card, input, panel gets a 2px ink outline. 1.5px on sticky notes (handled objects). Borders carry the identity.
- **Convention:** `bg-primary text-primary-foreground` (NOT `bg-primary text-primary`).
- **Yellow cannot carry cream text.** Contrast fails. Always use `--foreground` (Warm Ink) on Soft Yellow surfaces. Rule codified in `--primary-foreground`.
- **Destructive is rust, not red.** The Caregiver archetype does not shout. Warm Rust reads serious without aggression.
- **Streak uses Dusty Pink, not fire colors.** Competitors lean fire-orange on streaks. We lean affection-pink. The gesture is "you showed up again, how kind," not "don't break the chain or else."
- **Pushpins equalize.** No pushpin color is "better" than another — all held at matched chroma and lightness.
- **When in doubt, use less accent.** If a mockup has three accent hues in three places each, delete two thirds of them.

---

## 3. Typography System

### Font Stack

| Role | Font | License | Weight / Axes | Character |
|---|---|---|---|---|
| **Display** | Fraunces (Google Fonts / Fontshare) | SIL OFL — **free commercial use** | 400, 500, 600, 700; `SOFT` axis 0–100, `opsz` axis 9–144 | Modern serif with humanist warmth. Soft axis at 80–100 + matched opsz gives rounded terminals and optical-scale generosity — reads hand-drawn even in print. Default for headlines, board titles, hero, logo wordmark. |
| **Body** | Be Vietnam Pro (Google Fonts) | SIL OFL — **free commercial use** | 400, 500, 600, 700 | Humanist sans drawn for Vietnamese first, so base letters and stacked diacritics share one design. Keeps long reading comfortable at 16–18px. Not geometric (would feel tech), not grotesque (would feel corporate). |
| **Mono** | Source Code Pro (Adobe, Google Fonts) | SIL OFL — **free commercial use** | 400 | Technical precision, code-only. Vietnamese glyphs live in the same file, so code comments do not switch faces mid-line. |

**Fallback stacks:**
```css
--font-display: 'Fraunces', 'Iowan Old Style', Georgia, 'Times New Roman', serif;
--font-body:    'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', system-ui, sans-serif;
--font-mono:    'Source Code Pro', 'SF Mono', Menlo, Consolas, monospace;
```

**Vietnamese coverage rule:** every bundled face must contain the full Vietnamese
set (U+0102–0103, U+0110–0111, U+0128–0129, U+0168–0169, U+01A0–01A1,
U+01AF–01B0, U+1EA0–1EF9, and combining marks U+0300–0309). A face that covers
only Latin is rejected, because per-glyph fallback mixes typefaces inside one word.

### Type Scale

Fluid scale using `clamp()` for H1–H2 so hero text scales between mobile and desktop gracefully. All display sizes use Fraunces with Soft axis `≥60` and opsz axis matched to size.

| Level | Font | Size | Weight | LH | LS | Axes | Use |
|---|---|---|---|---|---|---|---|
| H1 (hero) | Fraunces | `clamp(2.5rem, 5vw + 1rem, 4.5rem)` | 500 | 1.05 | -0.02em | `SOFT 100, opsz 144` | Landing hero, above-the-fold only |
| H1 (default) | Fraunces | `clamp(2rem, 3.5vw + 0.5rem, 3rem)` | 500 | 1.1 | -0.015em | `SOFT 100, opsz 96` | Page titles, board names |
| H2 | Fraunces | `clamp(1.5rem, 2.5vw + 0.5rem, 2rem)` | 500 | 1.15 | -0.01em | `SOFT 100, opsz 96` | Section headlines |
| H3 | Fraunces | 1.75rem (28px) | 500 | 1.2 | -0.01em | `SOFT 80, opsz 48` | Subsection, card titles on marketing |
| H4 | Fraunces | 1.25rem (20px) | 500 | 1.3 | -0.005em | `SOFT 60, opsz 24` | In-product headings, feature blocks |
| Body Large | Be Vietnam Pro | 1.125rem (18px) | 400 | 1.6 | 0em | — | Marketing body, onboarding copy |
| Body | Be Vietnam Pro | 1rem (16px) | 400 | 1.55 | 0em | — | Default body, product text |
| Body Small | Be Vietnam Pro | 0.875rem (14px) | 400 | 1.5 | 0em | — | Secondary product text |
| Caption | Be Vietnam Pro | 0.8125rem (13px) | 500 | 1.4 | 0.01em | — | Metadata, timestamps |
| Overline | Be Vietnam Pro | 0.75rem (12px) | 600 | 1.3 | 0.08em uppercase | — | Section labels, eyebrow text |
| Code | Source Code Pro | 0.875rem (14px) | 400 | 1.6 | 0em | — | Code blocks, shortcuts |

### Typography Rules

- **Two families + mono. No third family.** Fraunces (display), Be Vietnam Pro (body), Source Code Pro (code).
- **Fraunces carries personality; Be Vietnam Pro does the work.** Every marketing headline, empty state headline, and onboarding title is Fraunces. Every UI label, form field, button text, tooltip is Be Vietnam Pro.
- **Display always uses SOFT axis ≥60.** The Soft axis is Fraunces's differentiator — without it, Fraunces reads like any other transitional serif. At 100 it reads hand-drawn. At `<60` it reads editorial-sharp, wrong register.
- **`opsz` axis follows size.** `opsz 144` for H1 (≥48px), `opsz 96` for H2 (32–48px), `opsz 48` for H3 (24–32px), `opsz 24` for H4 and below. This is how the serif stays generous at scale without becoming spiky at small sizes.
- **Body LH 1.5–1.6.** Lower = cramped, violates cozy register. Never below 1.5.
- **Body weight 400 by default.** Rarely 500. Never bold in body. Caregiver voice doesn't shout.
- **Sticky note content uses Be Vietnam Pro 16px/1.55.** Never Fraunces — the user's own words are body copy, not headlines.
- **Streak count numeral uses Fraunces (SOFT 100, opsz 144) at display size.** It's a small celebration.
- **Loading:** `font-display: swap` for Fraunces, Be Vietnam Pro, and Source Code Pro. Size-adjusted fallback metrics via `ascent-override` on `@font-face`.
- **Never italicize Fraunces display.** Italic allowed only at Body scale for true emphasis (book titles, etc.) — not for visual flourish.

---

## 4. Component Stylings

### Sticky Notes (core product element)

The signature surface. Handled objects — pulled from stack, pinned, dragged, settled.

| Property | Value |
|---|---|
| Size (default) | 240×240 (square); free-resize min 160px, max 480px |
| Border radius | 6px (`calc(var(--radius) - 0.5rem)`) |
| Background (neutral) | `var(--card)` |
| Background (color variant) | Pushpin-hue-50 step (e.g. `var(--yellow-50)` for Butter, `var(--pink-50)` for Coral). Outline stays `var(--border)` regardless of tint |
| Border | `1.5px solid var(--border)` — thinner than cards; paper, not placard |
| Shadow — resting | `2px 2px 0 0 oklch(0.32 0.01 60 / 0.18)` |
| Shadow — hovered | `3px 3px 0 0 oklch(0.32 0.01 60 / 0.22)` + `translate(-1px, -1px)` |
| Shadow — dragging | `6px 8px 16px 0 oklch(0.32 0.01 60 / 0.28)` |
| Shadow — pressed/selected | `2px 2px 0 0 oklch(0.32 0.01 60 / 0.18)` + focus ring (see Accessibility) |
| Resting tilt | `rotate(calc(-0.5deg + var(--note-jitter)))` where `--note-jitter` is ±1° seeded from note id |
| Hover behavior | Scale `1.015`, shadow grows, tilt normalizes toward 0° by 30% |
| Drag behavior | Scale `1.04`, tilt amplifies to ±2° (sign-preserved), shadow goes airborne, z-index top |
| Drop/settle (spring) | `spring-firm` — stiffness 420, damping 28, mass 1; 1 small overshoot, no oscillation |
| Pin integration | 16px filled circle at top-left, inset 12px from edges; fill pushpin-hue-500, stem (6×4px trapezoid) in hue-700; Light theme adds 1.5px `--foreground` stroke |
| Content padding | `var(--space-4)` (16px); top `var(--space-6)` (24px) if pin present |
| Typography | font-body 400, `var(--text-base)`, LH 1.5, color `var(--card-foreground)` |
| Cursor | `grab` on hover, `grabbing` during drag |
| Delete | Scale `0.92`, opacity → 0, tilt to -6° (sign-preserved), `var(--duration-slow)` (400ms), `var(--ease-in)` |

Each note stores a stable `--note-jitter` (±1°) seeded from note id — prevents re-renders from re-shuffling.

### Cards

| Property | Value |
|---|---|
| Background | `var(--card)` |
| Foreground | `var(--card-foreground)` |
| Border | `2px solid var(--border)` |
| Radius | `var(--radius)` — 14px default (small: 12px, large: 18px, hero: 24px) |
| Shadow (resting) | `var(--shadow-md)` |
| Shadow (clickable hover) | `var(--shadow-lg)`, `translate(-1px, -1px)`, `var(--duration-fast)` |
| Padding | `var(--space-6)` (24px) default — small: `var(--space-4)`, large: `var(--space-8)` |

Non-clickable cards do not animate on hover.

### Buttons

Six variants. Radius `calc(var(--radius) - 0.375rem)` = 8px — tighter than container.

| Variant | Background | Foreground | Border | Hover |
|---|---|---|---|---|
| `default` (primary) | `var(--primary)` | `var(--primary-foreground)` | `2px solid var(--border)` | bg → `var(--yellow-500)`, translate `-1px -1px`, shadow `sm → md` |
| `secondary` | `var(--secondary)` | `var(--secondary-foreground)` | `2px solid var(--border)` | bg → `var(--pink-500)`, shadow `sm → md` |
| `destructive` | `var(--destructive)` | `var(--destructive-foreground)` | `2px solid var(--border)` | bg → `var(--rust-600)`, shadow `sm → md` |
| `outline` | `var(--background)` | `var(--foreground)` | `2px solid var(--border)` | bg → `var(--muted)`, shadow `xs → sm` |
| `ghost` | transparent | `var(--foreground)` | `2px solid transparent` | bg → `var(--muted)` |
| `link` | transparent | `var(--foreground)` | none, 1.5px underline | underline thickens to 2px, color → `var(--ink-700)` |

**Sizes:**

| Size | Height | Padding X | Font | Icon | Notes |
|---|---|---|---|---|---|
| `sm` | 36px | `var(--space-3)` | `var(--text-sm)` / font-body 500 | 14px | Desktop-only. Bumps to 44px via `@media (pointer: coarse)` |
| `default` | **44px** | `var(--space-4)` | `var(--text-base)` / font-body 500 | 16px | Default — matches touch-target minimum |
| `lg` | 52px | `var(--space-6)` | `var(--text-lg)` / font-display 500 | 18px | — |
| `icon` | 44×44 | — | — | 18px | Square |

**States:** default / hover (150ms ease-out) / focus-visible (see Accessibility) / pressed (`translate(1px, 1px)` + `--shadow-pressed`, 75ms) / disabled (opacity 0.5, cursor not-allowed, no pointer events) / loading (text → spinner, width locks).

**One primary per view.** Demote competing actions to `secondary` or `outline`.

### Inputs / Forms

| Property | Value |
|---|---|
| Background | `var(--input)` |
| Foreground | `var(--foreground)` |
| Border | `2px solid var(--input-border)` |
| Radius | `calc(var(--radius) - 0.375rem)` — 8px |
| Height | 44px default / 36px sm / 52px lg |
| Padding | `0 var(--space-3)` (12px horizontal) |
| Font | font-body 400, `var(--text-base)` |
| Label | font-body 500, `var(--text-sm)`, gap `var(--space-2)` below |
| Helper text | font-body 400, `var(--text-xs)`, `var(--muted-foreground)` |
| Error text | font-body 500, `var(--text-xs)`, `var(--destructive)` |

**State matrix:**

| State | Treatment |
|---|---|
| Hover | No visual change (too noisy for form density). Cursor stays text |
| Focus-visible | See Accessibility — yellow outline + ink halo |
| Error | `border-color: var(--destructive)`. Message below field with alert icon (14px) inline |
| Disabled | `background: var(--muted); color: var(--muted-foreground); opacity: 0.5; cursor: not-allowed` |
| Read-only | `background: var(--muted); border-color: var(--border);` — distinguishable from disabled (no opacity drop) |

**Validation rule:** Validate on **blur**, never on **keystroke**. Caregiver archetype — don't scold mid-thought. Exception: password strength meter may update on keystroke since it's informational, not a scold.

### Canvas Grid

| Property | Value |
|---|---|
| Background | `var(--canvas-bg)` |
| Dot color | `var(--canvas-dot)` |
| Dot shape | Circle, 1.5px radius |
| Spacing | 32px on both axes |
| Rendering | `background-image: radial-gradient(circle, var(--canvas-dot) 1.5px, transparent 1.5px); background-size: 32px 32px;` |
| Treatment | Flat. No gradient, vignette, glass, or blur. |
| Persistence | Renders at all zoom 0.5×–2×; fades out below 0.4×, snaps to halftone above 2× |
| Pan easing | `var(--ease-out)` on momentum decay, `var(--duration-emphasis)` (600ms) for throw gestures |
| Zoom | Pinch/wheel linear with `var(--ease-in-out)`, anchor at cursor |
| Selection lasso | `1.5px dashed var(--ring)` border, `var(--yellow-100)` alpha 0.18 fill |
| Alignment guides | `1px solid var(--accent)` — appears during drag at 8px snap threshold, fades out on release |

Dot size stays 1.5px at all zoom levels (screen pixels, not world pixels). No snap-to-grid — visual hint only.

### Pushpin Picker

| Property | Value |
|---|---|
| Container | Popover, `var(--popover)` bg, `2px solid var(--border)`, `var(--shadow-lg)`, radius 12px, padding `var(--space-3)` |
| Layout | 3×3 grid of swatches, `var(--space-2)` (8px) gap |
| Swatch hit area | **44×44px** (WCAG AA) — padding 6px around 32px visual |
| Swatch visual | 32px circle, filled with pushpin hue |
| Swatch border | `1.5px solid var(--border)` |
| Swatch hover | Scale 1.12, shadow `xs` appears beneath |
| Swatch selected | `outline: 2px solid var(--ring); outline-offset: 2px`, scale 1.08 |
| Swatch tooltip | 400ms hover delay → "Butter", "Coral", etc. (font-body 400, `var(--text-xs)`) |
| "No pin" option | 10th swatch below grid, labeled "Remove pin", outline variant styling |
| Open animation | `modal-enter` (see Motion) |
| ARIA | Every swatch: `aria-label="Pushpin: {Name} — {generic color}"` |

### Streak Indicator (gamification core)

Pink-coded, never fire-coded. Caregiver brand position — celebrate showing up, don't threaten breaking.

| Property | Value |
|---|---|
| Container | Pill, height 32px, padding `0 var(--space-3)`, radius 9999px |
| Background | `var(--secondary)` (Dusty Pink) |
| Foreground | `var(--secondary-foreground)` |
| Border | `1.5px solid var(--border)` |
| Icon | Soft upward-leaf-blob (NOT flame), 14px, fill Warm Ochre `#D49B5F` — used positively here |
| Icon alternate | Tiger paw-print outline — toggle-able in settings for users who prefer a quieter cue |
| Label | font-body 500, `var(--text-sm)`, e.g. "3 days in a row" |
| Milestone states | Day 7 → badge bg rotates to Butter pushpin hue; Day 30 → Coral; Day 100 → Sage. Border + icon color stays consistent |
| Miss-day state | Icon swaps to pause-glyph (two vertical bars), bg → `var(--muted)`, label "Paused — welcome back when you're ready." No strike-through, no broken chain, no red |
| Milestone trigger | `streak-celebrate` animation (see Motion) |

**Microcopy rules:** Never use fire emoji, "Don't break it!", "X days until reset", or countdown timers. Always use "Nice —", "N days in a row", "Welcome back."

### Empty-state Illustration Frame

| Property | Value |
|---|---|
| Container | Centered column, max-width 360px, `var(--space-8)` gap vertical |
| Illustration slot | 200×200, flat-fill SVG, `2px solid var(--border)` outline style, chibi proportions |
| Mascot (optional) | Chibi tiger (cozy, at home in a nook) — see `tiger-wave` animation |
| Heading | font-display 500, `var(--text-xl)`, `SOFT 80, opsz 24`, `var(--foreground)` |
| Body | font-body 400, `var(--text-base)`, `var(--muted-foreground)`, max 1 sentence |
| CTA (optional) | Primary button, single action |

**Examples:** "No notes yet — grab a pushpin to start." / "All caught up. Tiger's taking a nap."

### Popover / Dropdown

| Property | Value |
|---|---|
| Background | `var(--popover)` |
| Foreground | `var(--popover-foreground)` |
| Border | `2px solid var(--border)` |
| Radius | `var(--radius)` — 14px |
| Shadow | `var(--shadow-lg)` |
| Padding | `var(--space-1)` container, items `px-2 py-1.5` |
| Backdrop | **None.** No `backdrop-blur` |
| Min/max width | 180px / 320px |
| Enter | `modal-enter` (scale 0.96→1, 150ms ease-out) |
| Exit | Opacity fade 100ms ease-in |

**Item states:** default `bg-transparent text-popover-foreground` / hover+kbd-highlighted `bg-accent text-accent-foreground` / disabled `opacity: 0.5` / separator `1px solid var(--border)` with `my-1`.

### Badges

| Variant | Background | Foreground | Border |
|---|---|---|---|
| Default | `var(--primary)` | `var(--primary-foreground)` | `1.5px solid var(--border)` |
| Secondary | `var(--secondary)` | `var(--secondary-foreground)` | `1.5px solid var(--border)` |
| Destructive | `var(--destructive)` | `var(--destructive-foreground)` | `1.5px solid var(--border)` |
| Outline | transparent | `var(--foreground)` | `1.5px solid var(--border)` |

Height 22px, padding `0 var(--space-2)` (8px), radius 9999px (pill) or 6px (chip), font `var(--text-xs)` / font-body 500 / letter-spacing `0.01em`.

---

## 5. Layout Principles

### Spacing Scale

Base: 4px (0.25rem). 16 steps covers component interior through section-level layout.

```css
--space-1:  0.25rem;  /* 4px  — icon-to-label gap, tight chip padding */
--space-2:  0.5rem;   /* 8px  — stacked inline, button icon gap */
--space-3:  0.75rem;  /* 12px — compact input padding-y */
--space-4:  1rem;     /* 16px — default input/button padding-y, card interior gutter */
--space-5:  1.25rem;  /* 20px — card padding small */
--space-6:  1.5rem;   /* 24px — card padding default */
--space-8:  2rem;     /* 32px — card padding large, section gap small */
--space-10: 2.5rem;   /* 40px — section gap */
--space-11: 2.75rem;  /* 44px — hit-target minimum */
--space-12: 3rem;     /* 48px — section gap large */
--space-14: 4rem;     /* 64px — hero vertical rhythm */
--space-15: 5rem;     /* 80px — page section vertical */
--space-16: 6rem;     /* 96px — page top/bottom padding */
```

### Border Radius

```css
--radius: 0.875rem;  /* 14px */
```

**Archetype justification (Caregiver 70% + Everyperson 30%):** Caregiver maps canonically to Soft (0.5rem). Everyperson maps to Moderate (0.375rem). Pure archetype read lands at 0.4–0.5rem — but the Cozy Playful / Soft Neo-Brutalism / Storybook direction pushes toward Rounded (Jester/Lover). 0.875rem (14px) bridges Caregiver warmth and Storybook chunk, sitting midway in the 12–16px card range. Derives cleanly to smaller and larger surfaces without arbitrary values.

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 0.375rem (6px) | Sticky notes (handled-object exception) |
| `--radius-md` | 0.5rem (8px) | Buttons, inputs, chips, select triggers — tighter than container |
| `--radius-lg` | 0.75rem (12px) | Small cards |
| `--radius` | 0.875rem (14px) | **Base** — default cards, dropdowns, popovers |
| `--radius-xl` | 1.125rem (18px) | Large cards, modals, feature blocks |
| `--radius-2xl` | 1.5rem (24px) | Hero cards, landing sections |
| `--radius-full` | 9999px | Pills, avatars, circular buttons, streak pill |

Sticky notes break downward from the base (6px is less round than the chrome around them) — handled, moved, personalized objects need that register.

---

## 6. Shadows & Elevation

7-level shadow system, **all warm-ink alpha, offset down-right only** (the paper sits on the table; light comes from upper-left). Sticky-note and pressed shadows use the flat-drop Neo-Brutalist style (no blur).

| Level | Value | Use |
|---|---|---|
| `--shadow-none` | `none` | Flat elements |
| `--shadow-xs` | `0 1px 0 0 oklch(0.32 0.01 60 / 0.10)` | Hairline lift — inputs at rest |
| `--shadow-sm` | `0 2px 0 0 oklch(0.32 0.01 60 / 0.15)` | Cards at rest, resting buttons |
| `--shadow-md` | `0 3px 0 0 oklch(0.32 0.01 60 / 0.22), 0 6px 12px -4px oklch(0.32 0.01 60 / 0.10)` | Raised cards, hover state |
| `--shadow-lg` | `0 4px 0 0 oklch(0.32 0.01 60 / 0.25), 0 10px 20px -6px oklch(0.32 0.01 60 / 0.12)` | Popovers, dropdowns, tooltips |
| `--shadow-xl` | `0 6px 0 0 oklch(0.32 0.01 60 / 0.28), 0 16px 32px -8px oklch(0.32 0.01 60 / 0.14)` | Modals, dialogs |
| `--shadow-sticky` | `2px 2px 0 0 oklch(0.32 0.01 60 / 0.18)` | Sticky notes on canvas (offset down-right, no blur) |
| `--shadow-pressed` | `inset 0 2px 0 0 oklch(0.32 0.01 60 / 0.15)` | Pressed-button state |

**Dark theme:** Shadow color shifts to `oklch(0 0 0 / α)` with alpha `+0.10` — dark shadows need more visibility; keep warm tint out so they don't glow.

**Shadow progression on notes:** Resting `sticky` → Hovered `md` + `translate(-1px, -1px)` → Dragging airborne `6px 8px 16px` soft-blur → Dropped spring back to `sticky`.

### Z-Index Scale

| Token | Value | Use |
|---|---|---|
| `--z-behind` | -1 | Canvas dot grid |
| `--z-base` | 0 | Canvas surface |
| `--z-raised` | 10 | Sticky notes on canvas |
| `--z-selection` | 20 | Active/selected note outline |
| `--z-sticky-header` | 30 | App headers, sticky toolbars |
| `--z-dropdown` | 100 | Pin picker, context menus |
| `--z-popover` | 200 | Tooltips, popovers |
| `--z-overlay` | 300 | Side panels, board overlay |
| `--z-modal-backdrop` | 400 | Modal scrim (85% alpha — the ONE translucent surface) |
| `--z-modal` | 500 | Modal content |
| `--z-toast` | 600 | Toasts, snackbars |
| `--z-tooltip` | 700 | Tutorial tooltips, coach marks |

---

## 7. Iconography

### System

- **Grid:** 24×24px base, 2px safe padding (20×20 live area)
- **Stroke weight:** 1.75px (slightly thicker than Tabler default — matches chunky register)
- **Corner radius:** 2px minimum on stroke end-joins
- **End caps / joins:** Round
- **Style:** Line with selective fills. Base set: Tabler Icons modified to Nook stroke weight.
- **Color:** Inherits `currentColor` from parent — `var(--foreground)` or `var(--muted-foreground)` default
- **UI size:** 20px default; 16px inline-text; 24px toolbar; 32px decorative

### Icon States

- **Default** → `var(--muted-foreground)`, stroke only
- **Hovered** → `var(--foreground)`
- **Active/selected** → filled variant with `var(--primary)` fill and `var(--foreground)` stroke
- **Destructive** → `var(--destructive)`
- **Never use pushpin colors or Soft Yellow fill for system icons.** Yellow is for primary action / ring / streak / one hero moment — not an icon state.

### Nook-Specific Icons

| Icon | Context |
|---|---|
| Chibi tiger mark (logo) | App icon, favicon, splash screen |
| Nook arch silhouette (simplified logo) | Rounded sheltering-arch/niche shape with two cream eye-dots and a curved smile tucked inside — favicon 16–24px, menu-bar template, notification badge |
| Pushpin | 9 variants, pin picker — filled circle with short pointed stem, 20×20; Light theme adds 1.5px ink stroke for graphical contrast |
| Streak flame | Soft upward leaf-blob (NOT classical flame), Warm Ochre fill, ink 1.75px outline |
| Streak paw-print | Alternate cue — one pad + three toes, Dusty Pink fill, ink outline |
| Checkmark | Rounded, slightly tilted, hand-drawn feel — Muted Green fill |
| Search | Magnifying glass with unusually round lens (16px circle, 4px handle), stroke 1.75px |
| Empty-state star | Chunky four-point star with rounded corners, 48px — Soft Yellow fill, ink outline |
| Canvas/Board | Simple rectangle with small dot inside |
| Note/Sticky | Rectangle with top-left dog-ear |
| Theme toggle | Sun (Light) / Moon (Dark) |

### Platform Icon Specifications

One subsection per declared platform. Surfaces not listed are out of scope — if a new platform is declared in `BRAND.md`, add the icon spec here first. All icons derive from a single `1024×1024` master: full-artwork chibi tiger (cozy, no helmet), rendered in the soft muted palette on a warm cream `#F6EFE2` tile. Final tiger artwork is pending a designer; the derivation pipeline (sizes, cream tile, warm-ink border) holds regardless of the final geometry. Below 32px the simplified nook arch silhouette takes over (see "Nook arch silhouette" in the table above).

#### Web (favicon + PWA)

- **Master:** Same `1024×1024` full-artwork source.
- **Favicon variants:**
  - `favicon.ico` — multi-res `16, 32, 48` using the nook arch silhouette (under 32px the face doesn't resolve).
  - `favicon-16x16.png`, `favicon-32x32.png` — nook arch silhouette, warm ink on cream.
  - `favicon-48x48.png` and above — full-artwork tiger.
- **Apple touch icons (iOS home-screen install):**
  - `apple-touch-icon.png` at `180×180` — full-artwork, **no rounded corners** (iOS applies its own rounded-rect mask).
  - Safe area: Apple's 10% inset within the square → artwork fits `162×162` centered.
- **PWA manifest icons (`manifest.webmanifest`):**
  - `icon-192.png` — full-artwork, `purpose: "any"`.
  - `icon-512.png` — full-artwork, `purpose: "any"`.
  - `icon-192-maskable.png` — full-artwork with extra `20%` safe-zone padding on all sides (artwork fits within `115×115` of `192×192`), `purpose: "maskable"`. Android's adaptive mask crops aggressively; the padding protects the artwork.
  - `icon-512-maskable.png` — same treatment, `307×307` safe area within `512×512`, `purpose: "maskable"`.
- **Derivative sizes to emit:** `16, 32, 48` (favicon), `180` (apple-touch), `192, 512` (PWA any), `192, 512` (PWA maskable with padding).

#### Email (header / logo in transactional templates)

- **Master:** Same source.
- **Inline PNG at `120×40`:** Primary combination mark (tiger + "Nook" wordmark in Fraunces Medium). Delivered as `@2x` (`240×80`) with `width="120"` in HTML to stay crisp on retina mail clients.
- **Fallback:** If the client strips images (text-only mode), the wordmark `Nook` renders via system serif fallback `Iowan Old Style, Georgia, serif`.
- **Do not embed SVG:** Most mail clients strip or mis-render SVG. Always PNG for email.

---

## 8. Imagery & Visual Direction

### Photography

- **Mood:** Warm, analog, lived-in, unhurried, honest. Art-book-on-cream-stock feel. Matte, composed.
- **Lighting:** Natural only. Warm color temperature (3000–3500K). Soft diffused — overcast window, late-afternoon golden, morning through a curtain. Never harsh direct sun, never flash, never ring-light. Soft shadows, not hard-edged.
- **Color treatment:** Low saturation (-15 to -25% from camera default). Warm temperature push (+300–500K). Slight matte black-point lift so blacks sit around `#2A2724` ink territory, never true `#000`. Consistent LUT across product photography.
- **Subjects:** Hands drawing, writing, arranging — fingers and wrists in frame, faces optional. Well-worn notebooks, pressed pages, pen on cream paper. Wooden desks, ceramic mugs, linen, textured paper, soft fabric. Single focused person in a domestic or café context. Sunlight falling across a surface.
- **Composition:** Overhead flatlay or slight-angle table shots. Generous negative space — 40%+ of the frame is often empty surface. Asymmetric, rule-of-thirds or off-center. Never centered-and-staged.
- **What to avoid:** Enterprise office shots (glass walls, open-plan, whiteboard sessions). Diverse-team-laughing-at-laptop stock photography. Cool-blue fluorescent office lighting. AI-generated imagery (impossible hands, melted backgrounds, too-perfect symmetry). Gold-foil / luxury register (champagne, marble, brass hardware). Glassmorphism dashboard screenshots. Cold-temperature grades, teal-and-orange cinematic LUTs. Heavy bokeh.

### Naive Hand-Drawn Illustrations

Used for onboarding scenes (three max), empty states, marketing hero art (one per page max).

**Rules:**
- Flat fill colors from the brand palette only — no gradients, no shading
- Outline in Warm Ink at 2px stroke
- Proportions slightly off — not anatomically correct; slightly chibi
- Low detail — a hand might be three lines, a plant three leaves, a cat two ovals and dots
- Hand-drawn imperfection — lines wobble a little, circles aren't perfect circles
- **Reference register:** Finch empty states, Rainbow Timer character art, Croissant illustrations, 1970s children's book interiors
- **Not:** corporate-flat (Notion/Linear illustration style), isometric tech illustration, 3D render, motion-blur, depth-of-field effects

### Brand Devices

- **Dot Grid:** 32px spacing, 1.5px dots at `var(--canvas-dot)`. Flat, no glass, no glow.
- **Paper Card:** 14–16px radius, 2px ink border, flat cream fill, soft short shadow. Base repeating motif.
- **Pushpin Cluster:** Three pushpins of different palette colors loosely arranged. Used as brand flourish in marketing section dividers, empty states, social headers. Never in product chrome.
- **Stripe Flourish:** 3–5 short parallel hand-drawn strokes of Dusty Pink or Muted Green. Used as subtle texture in large empty marketing areas. Never inside product chrome.
- **Soft Yellow Accent Block:** Solid Soft Yellow block for splash, share cards, one hero section per marketing page. Reverse-out logo in Warm Ink. How the accent earns its moment — decisively, not spread across elements.

---

## 9. Motion & Animation

### Principles

1. **Unhurried.** Nothing rushes the user. No urgency timers, no "don't miss out" bounces. Durations bias toward the slower end of what's responsive. *(Caregiver)*
2. **Handled, not hovered.** Objects users touch (notes, pins) behave like physical objects — they have weight, settle with spring, tilt under pressure. The Caregiver promise: the app takes care of your thoughts as if they were real.
3. **Warm celebration, never spectacle.** Milestones get a small hop, a gentle glow, a tiger wave — never confetti, never full-screen takeovers. *(Everyperson)* Encouragement without a parade.

### Duration Scale

| Token | Duration | Use |
|---|---|---|
| `--duration-instant` | 75ms | Focus ring appear, press feedback, color swaps |
| `--duration-fast` | 150ms | Hover state, popover enter, button feedback |
| `--duration-normal` | 250ms | Card hover, modal backdrop, crossfades |
| `--duration-slow` | 400ms | Modal panel enter, note delete, theme swap |
| `--duration-emphasis` | 600ms | Streak celebrate, tiger-wave, hero reveals |

### Easing

```css
--ease-out:    cubic-bezier(0.16, 1, 0.3, 1);
--ease-in:     cubic-bezier(0.7, 0, 0.84, 0);
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
```

**Springs:**

| Spring | Stiffness | Damping | Mass | Use |
|---|---|---|---|---|
| `spring-firm` | 420 | 28 | 1.0 | Note settle, button release, modal enter |
| `spring-bouncy` | 280 | 14 | 1.0 | Pushpin pull/drop, swatch press — 2–3 oscillations |
| `spring-gentle` | 180 | 22 | 1.0 | Tiger-wave, streak hop — soft and warm |

Notes settle decisively; pins wobble; mascot bobs gently.

### Named Animations

| Name | Duration / Spring | Easing | Description |
|---|---|---|---|
| `note-pop-in` | `spring-firm` | — | New note: scale 0.6→1, opacity 0→1, rotate to `--note-jitter`. Origin at cursor position |
| `note-hover` | 150ms | `--ease-out` | Scale 1→1.015, shadow `sticky → sticky-hover`, tilt normalizes 30% toward 0°. Reverses at same duration on leave |
| `note-drag` | 75ms | `--ease-out` | Scale 1.04, tilt ±2° (sign-preserved), shadow airborne, z-index top. Cursor grabbing |
| `note-settle` | `spring-firm` | — | Drop: scale 1.04→1 (overshoot 0.985 at 60%), tilt back to `--note-jitter`, shadow airborne→resting |
| `note-delete` | 400ms | `--ease-in` | Scale 1→0.92, opacity 1→0, tilt to -6°, translate +8px. Note "falls off the board" |
| `pushpin-pull` | 75ms | — | Scale 1→1.15, cursor-follow 1:1 (no spring during drag) |
| `pushpin-drop` | `spring-bouncy` | — | Scale 1.15→1 overshoot to 1.08 and 0.96, tilt wobbles -4° → +3° → -2° → 0 |
| `streak-celebrate` | 600ms | `spring-gentle` | Day 7/30/100: badge scales 1→1.15 with `var(--pink-200)` glow → hops -6px → settles back. Fires `tiger-wave` in parallel if mascot on screen |
| `tiger-wave` | 600ms | `spring-gentle` | Mascot opacity 0→1 over 250ms, paw-arm rotates -10°→20°→-5°→10°→0, body bobs -2px. Triggers on first empty-board visit or return after 3+ day absence |
| `modal-enter` | 400ms | `--ease-out` | Backdrop opacity 0→1 (250ms), panel scale 0.96→1 + opacity 0→1 + translate +8px→0 |
| `modal-exit` | 250ms | `--ease-in` | Panel scale 1→0.98 + opacity 1→0, backdrop opacity 1→0 |
| `theme-crossfade` | 600ms | `--ease-in-out` | Viewport CSS-filter blend; notes/pins/illustrations inherit the crossfade, no per-element animation |
| `focus-ring-appear` | 75ms | `--ease-out` | Outline-width 0→2px, box-shadow halo 0→1px, opacity 0→1 |

### Ambient (Marketing Only — Landing Page)

These run **only** on marketing pages, never in-product.

- **Hero notes breathe:** 3 demo notes tilt ±0.3° over 8s, staggered 2.6s. `ease-in-out`, infinite. Disabled for reduced-motion.
- **Pushpin shimmer:** Subtle `background-position` shift on pin glossy highlight, 6s cycle, infinite, `ease-in-out`.
- **Tiger peek:** Chibi tiger pokes from behind a note every 45s, visible 2s, `tiger-wave` variant. Fires only if user idle > 30s.
- **Parallax on scroll:** Notes at different z-depths move at 0.85×, 1×, 1.15× scroll rate. Linear mapping.

### Motion Safety

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: var(--duration-instant) !important;
    scroll-behavior: auto !important;
  }

  /* Notes: no spring settle, no tilt, no scale — preserve feedback via shadow/opacity */
  .note { transform: none !important; transition: opacity 75ms linear, box-shadow 75ms linear !important; }
  .note--dragging { box-shadow: var(--shadow-lg) !important; }

  /* Pushpin: snap instead of wobble */
  .pushpin { transition: none !important; }

  /* Streak: color flash only, no hop */
  .streak-badge--celebrate {
    background: var(--pink-200) !important;
    transition: background var(--duration-normal) linear !important;
  }

  /* Tiger-wave: appears via opacity only */
  .tiger-mascot { transform: none !important; opacity: 1; transition: opacity 250ms linear !important; }

  /* Modals: opacity crossfade, no slide */
  .modal-panel { transform: none !important; }

  /* Theme: instant swap, no filter blend */
  html.theme-transitioning { transition: none !important; }

  /* Ambient (marketing): fully suppressed */
  .ambient-animation { animation: none !important; }
}
```

**Principle:** Reduced motion removes the *spring and drama*, not the *feedback*. State changes still render (shadows change, rings appear, modals show) — only motion between states is removed.

---

## 10. Accessibility

Methodology: WCAG 2.1 relative luminance (`L = 0.2126·R + 0.7152·G + 0.0722·B` with sRGB linearization). Contrast ratio `(L_lighter + 0.05) / (L_darker + 0.05)`.

### Contrast Audit — Light Theme

| Pairing | Hex | Ratio | Status |
|---|---|---|---|
| `--foreground` on `--background` | `#2A2724` / `#F6EFE2` | 12.99:1 | AAA |
| `--card-foreground` on `--card` | `#2A2724` / `#FBF6EC` | 13.79:1 | AAA |
| `--primary-foreground` on `--primary` | `#2A2724` / `#F7D774` | 10.56:1 | AAA |
| `--secondary-foreground` on `--secondary` | `#2A2724` / `#E8B7B0` | 8.37:1 | AAA |
| `--muted-foreground` on `--background` | `#625A51` / `#F6EFE2` | 5.30:1 | AA |
| `--accent-foreground` on `--accent` | `#2A2724` / `#A3BFA0` | 7.44:1 | AAA |
| `--destructive-foreground` on `--destructive` | `#FBF6EC` / `#B85042` | 4.57:1 | AA |
| `--border` on `--background` (UI 3:1) | `#40392F` / `#F6EFE2` | 9.96:1 | AA UI |
| `--ring` + ink halo on `--background` (UI 3:1) | `#F7D774` inner + `#2A2724` halo / `#F6EFE2` | 12.99:1 (via halo) | AA UI |

### Contrast Audit — Dark Theme

| Pairing | Hex | Ratio | Status |
|---|---|---|---|
| `--foreground` on `--background` | `#EFE6D4` / `#252220` | 12.75:1 | AAA |
| `--card-foreground` on `--card` | `#EFE6D4` / `#302B27` | 11.29:1 | AAA |
| `--primary-foreground` on `--primary` | `#252220` / `#F7D774` | 11.24:1 | AAA |
| `--secondary-foreground` on `--secondary` | `#252220` / `#E0A9A1` | 7.80:1 | AAA |
| `--muted-foreground` on `--background` | `#A89F8E` / `#252220` | 4.62:1 | AA |
| `--accent-foreground` on `--accent` | `#252220` / `#94AE90` | 6.56:1 | AAA |
| `--destructive-foreground` on `--destructive` | `#EFE6D4` / `#A84A3D` | 4.62:1 | AA |
| `--border` on `--background` (decorative 3:1) | `#6C6258` / `#252220` | 2.85:1 | AA-approximate (decorative only) |
| `--input-border` on `--input` (functional 3:1) | `#776C61` / `#302B27` | 3.02:1 | AA UI |

### Focus Indicators

```css
:focus-visible {
  outline: 2px solid var(--ring);            /* yellow inner */
  outline-offset: 2px;
  box-shadow: 0 0 0 1px var(--foreground);   /* 1px ink halo — ensures 3:1 on light surfaces */
  border-radius: inherit;
}

.sticky-note:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--ring),
              0 0 0 3px var(--foreground),
              var(--shadow-sticky);
}
```

- **`:focus-visible` only** — mouse clicks do not trigger the ring.
- **Never `outline: none`** without a replacement.
- **Ring ≥ 2px, offset ≥ 2px, halo 1px.** The halo satisfies WCAG 1.4.11 for UI component contrast on light surfaces where yellow-on-cream fails 3:1.
- **Keyboard focus follows DOM order.** No positive `tabindex`.
- **Skip-to-content** is the first focusable element on every page, visible only when focused. Canvas-heavy UI gets additional skip links: "Skip to today's notes", "Skip to pushpin picker."

### Touch & Click Targets

Nook targets **WCAG 2.5.5 AAA (44×44 CSS px)** across interactive surfaces.

| Element | Visual | Hit area | Mechanism |
|---|---|---|---|
| Button `sm` | 36px | 44px on touch | `@media (pointer: coarse) { min-height: 44px; }`. Desktop-only otherwise |
| Button `default` | 44px | 44px | — |
| Button `icon` | 44×44 | 44×44 | — |
| Input | 44px | 44px | — |
| Pushpin picker swatch | 32px circle | 44×44 wrapper | Wrapper is 44×44, swatch visual centered via 6px padding |
| Pushpin on sticky note | 16px | 44px (when interactive) | `::before { inset: -14px; content: ''; }` expands hit area |
| Rich-text toolbar button | 36×36 | 44×44 | `::before { inset: -4px; }` |

**≥8px gap** between adjacent interactive targets.

### Color Independence (WCAG 1.4.1)

Every stateful indicator uses ≥2 non-color channels:

| Element | Color | Channel 1 | Channel 2 |
|---|---|---|---|
| Error state | Warm Rust border | Alert icon | Text "Error: …" |
| Warning | Warm Ochre surface | Warning icon | "Warning" label |
| Success | Muted Green | Check icon | "Saved" text |
| Sticky pin | Pin color | Spatial position | Note text + `aria-label` with color name |
| **Streak miss-day** | `--muted` bg | Pause-glyph icon (two vertical bars) | Text "Paused — welcome back when you're ready" |
| Theme indicator | Bg shift | Sun/moon icon | `aria-label` "Switch to dark/light mode" |
| Note selection | Hairline outline | Bg tint | Corner handles |
| Required field | Rust asterisk | `*` character | `aria-required="true"` + label "(required)" |

**Pushpin accessibility:**
- All 9 pins carry `aria-label="Pushpin: {Name} — {generic color}"` (e.g., "Pushpin: Butter — yellow"). Screen readers announce: *"Pushpin: Butter. Press Enter to apply."*
- Light theme renders each pin with a 1.5px `var(--foreground)` ink stroke so graphical contrast ≥3:1.
- Optional **a11y-mode** toggle in settings adds a 4px shape stamp inside each pin (●, ◆, ▲, ■, ★, ✚, ✖, ◐, ◑) to disambiguate same-family hues (sage/moss, rose/coral, butter/peach) for colorblind users.

### Nook-Specific Keyboard Navigation

Spatial UIs are hostile to screen readers by default. Mitigation:

| Action | Shortcut |
|---|---|
| Enter canvas | `Tab` to region |
| Pan canvas | `Arrow keys` (40px) / `Shift+Arrow` (160px) |
| Zoom in/out | `+` / `-` or `Ctrl+=` / `Ctrl+-` |
| Zoom to fit | `0` |
| Cycle notes | `Tab` / `j` (next), `Shift+Tab` / `k` (prev) |
| Edit focused note | `Enter` |
| Exit edit | `Esc` |
| Create note at viewport center | `n` |
| Delete focused note | `Delete` / `Backspace` |
| Open pin picker for focused note | `p` |

### Screen-Reader Sticky Note Labels

Every note carries:
```
aria-label="Sticky note, Butter pin (yellow), at column 3 row 5. Content: 'Ship landing page by Friday'. Press Enter to edit, Delete to remove."
```

Canvas region has `aria-live="polite"` for state announcements.

### Zoom / Text Scaling (WCAG 1.4.4, 1.4.10, 1.4.12)

- 200% browser zoom works; components in `rem` (root 16px).
- Reflow down to 320px viewport without horizontal scroll.
- Text-spacing overrides apply cleanly (no clipping).
- Pinch-zoom on touch: `user-scalable=yes, maximum-scale=5`.
- **Canvas zoom is separate from UI zoom** — UI text respects OS font-size preference; canvas pan/zoom does not override it.

### Motion Safety (WCAG 2.3.3)

Full `prefers-reduced-motion` block specified in Section 9. Additional rules:

- No animation flashes >3 times/second (WCAG 2.3.1).
- Theme toggle is user-initiated (not auto by time-of-day).
- Canvas pan/zoom animations user-initiated; inertia ≤600ms.
- Tiger mascot idle animation caps at <5s loop or provides pause control.

### Outstanding Risks (Tracked)

1. `--muted-foreground` light at 5.30:1 — passes AA with safety margin. Hold the line; don't lighten.
2. `--border` dark at 2.85:1 against bg — below 3:1 but intentionally used only decoratively; `--input-border` at 3.02:1 handles functional boundaries.
3. Pushpin hue-pair collision (sage/moss, rose/coral, butter/peach) for deuteranopia/tritanopia — the a11y-mode shape overlay is the mitigation; pin-renaming is a possible follow-up.

---

## 11. Do's and Don'ts

### Do

- Set every surface on Cream `#F6EFE2` or Warm Charcoal `#252220` — the two true anchors
- Give every card a 2px Warm Ink border. The outline is the identity
- Use Soft Yellow only for primary CTA, focus ring, streak fill, one hero block per marketing page
- Use Dusty Pink for streak and celebration moments — never for errors, never for destructive
- Use Muted Green for success, progress, completion — never for error "progress"
- Let headlines breathe in Fraunces with Soft axis ≥60, opsz matched to size
- Keep body in Be Vietnam Pro at 16–18px, line-height 1.5–1.6
- Round card corners at 12–18px. Round hero cards up to 24px
- Shadow offset down-right only, warm-ink alpha, short blur. Paper sits on table
- Give sticky notes a half-degree tilt for handmade feel. Randomize per note within ±1°
- Equalize pushpin colors — no "default favorite." All 9 first-class
- Use naive hand-drawn illustrations for empty states and onboarding — imperfect, chibi, flat-fill, ink-outlined
- Use warm analog photography with 3000–3500K temperature and 40%+ negative space
- Let the logo sit on a solid cream or warm-charcoal card when context is busy
- Use mono (Source Code Pro) for code and keyboard shortcuts only — never for voice or body
- Treat whitespace as a feature. Resist density
- Apply focus ring with ink halo universally via `:focus-visible`
- Add `aria-label` to every pushpin naming the color ("Pushpin: Butter — yellow")

### Don't

- Don't use pure white `#FFFFFF` or pure black `#000000`. Ever.
- Don't use glassmorphism, `backdrop-filter`, or any translucency except the 85% modal scrim
- Don't use hairline borders (<1.5px). Chunky or not at all
- Don't use cool-grey neutrals. All neutrals warm (hue 55–82)
- Don't let chroma exceed 0.15 in any surface or accent. Saturation breaks the register
- Don't use fire-orange or red-red for streaks. Dusty Pink + Warm Ochre only
- Don't set Fraunces with SOFT axis below 60. Without the softness, it's just another serif
- Don't italicize Fraunces at display size. Editorial italic reads wrong register
- Don't mix a third font family. Two (display + body) + one mono, that's it
- Don't use metallic, gradient, foil, or bevel registers — flat cozy fills only
- Don't use corporate stock photography — no open-plan offices, no "teams at laptop," no handshakes
- Don't use AI-generated imagery in marketing. Real photos or hand-drawn illustration only
- Don't use isometric, 3D-rendered, or gradient-heavy illustrations
- Don't make shadows cool-grey or neutral black. All shadows warm-ink alpha
- Don't center-stage-photograph product moments. Off-center, negative space, lived-in
- Don't let the streak counter feel like a punishment. Pink affection, ochre glow, paw-print alternate — never a breaking-chain warning
- Don't gamify for retention — streaks celebrate, they don't threaten
- Don't remove focus outlines. `outline: none` without replacement is banned
- Don't use color-only state indicators. Every state needs icon + text + color
- Don't auto-advance onboarding or tutorials — user pace always
