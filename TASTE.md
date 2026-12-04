# Nook taste

The judgment that tokens cannot hold. Values: [DESIGN.md](DESIGN.md). Designs:
[Doop canvas "Nook"](https://doop.design/c/qIBxSW5sOx).

## North star

A small, snug corner where scattered thoughts can settle. Every surface, word
and small animation says: you can think slowly here, and someone gentle keeps
the lights on. Tagline: "Room to think."

## References

- A picture book reprinted for adults: generous, forgiving, curious.
- Index cards, felt pushpins and matte paper on a wooden table.
- No outside reference sites are on record. See Open questions.

## Always

- Set every surface on cream or warm charcoal, with a 2 px warm-ink outline.
- Keep the mark on a solid cream or charcoal surface; add a card behind it on
  busy backgrounds.
- Use naive, hand-drawn, flat-fill illustration with ink outlines for empty
  states and onboarding.
- Use warm analog photography with plenty of negative space.
- Treat whitespace as a feature. Let the user set the pace.
- Make limits plain, with the next useful action.

## Never

- Glass, blur, gradients, metallic, foil or bevel finishes.
- Hairline borders under 1.5 px, cool-grey neutrals, or chroma above 0.15.
- Pure white or pure black.
- Fire-orange or red for streaks; a broken-chain warning; guilt for a missed
  day.
- Confetti, XP, leaderboards, red badges or urgency countdowns.
- Stretch, skew, rotate or recolour the mark; use it as a pattern or sticker.
- Corporate stock photos or AI-generated images in marketing.
- Auto-advancing onboarding or tours.

## Voice

Caregiver first, Everyperson second: a kind presence that believes in the user
and stays near without hovering.

| Attribute | Do | Don't |
| --- | --- | --- |
| Warm | "A blank space, just for you. Drop a note anywhere." | "Welcome! Get started by creating your first note." |
| Unhurried | "Nice — three days in a row." | "🔥 STREAK 3! Don't break it tomorrow!" |
| Plainspoken | "Notes live on a canvas. Drag them anywhere. They stay where you put them." | "Unlock infinite spatial workflows to supercharge your ideation." |
| Humble | "We paused your streak for you. Pick it up whenever." | "You lost your streak. Come back soon!" |
| Kind, not cloying | "Something didn't save. Your note is still here — try again?" | "Oopsie! 😅 Looks like we goofed!" |

- Second person, short sentences, contractions. Never "optimize", "unlock",
  "level up" or "productivity".
- Product UI is short and quiet: "Nothing here yet. Drop a note to begin."
- Errors say what happened, what is safe and what to try. Never "failed",
  never all caps.

## Decisions

| Date | Decision | Why | Source |
| --- | --- | --- | --- |
| 2026-10-08 | PWA icons and social cards use the simplified arch mark | The tiger art is not drawn yet | git history of `app/public` |
| 2026-11-09 | Be Vietnam Pro and Source Code Pro replace General Sans and JetBrains Mono | Full Vietnamese glyphs in one face | [PR #13](https://github.com/forsvn-labs/nook/pull/13) |
| 2026-09-10 or earlier | Streaks forgive: a missed day pauses, it does not break | Care over retention | `brand/BRAND.md` (git history) |
| 2026-09-10 or earlier | Free on the web, no paid tiers; limits are plain capacity | A quiet room, not a funnel | `brand/BRAND.md` (git history) |

## Open questions for Hung

- Surface map "Use on" column: where must the arch mark appear?
- The tiger-in-a-nook mark waits for a designer. Is it still planned, or is
  the arch mark final?
- The old brand doc sets the wordmark at Fraunces Soft 100, opsz 144; the app
  uses opsz 48, Soft 80. Which is the rule?
- The positioning, origin story and FORSVN signature from `brand/BRAND.md`
  (git history): add a short version to VISION.md?
- Which outside sites, if any, are the visual references?
