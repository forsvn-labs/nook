# Nook UI directions brief (2026-12)

Nook is a personal corner on the web. It is one big canvas. You drop, paste
or make anything on it, and it stays where you put it, saved in your
browser. A video URL, a sentence, a photo, a PDF, a song link, a tweet, a
color, a map pin: all of it becomes a thing on the canvas with a real
preview or thumbnail. The canvas is allowed to be messy. Messy is the point.

The owner wants new UI directions. **Modern and fun first.** One direction
may be classy. Stop looking like a professional B2B SaaS: no dashboard
chrome, no sidebars full of settings, no corporate grey. It must feel like
*my* corner: funny, warm, personal, a bit chaotic, and a joy to drop things
into.

This brief is for one of eight competing directions. The owner picks one.

## What changed from today's taste

Read TASTE.md, DESIGN.md and VISION.md for context, but you are **not**
bound by the TASTE.md "Never" list or today's tokens. The owner moved away
from "calm" toward "fun, personal, messy". Keep only these from today:
contrast that passes WCAG AA for text, Vietnamese text that renders in one
face (pick fonts with full Vietnamese support), and the user's control
(nothing auto-advances, no guilt, no streak pressure).

## Things a person drops (show at least 12 on the main canvas)

Each one needs a believable preview, not a grey box:

- YouTube or TikTok video URL: thumbnail, duration, play affordance.
- Web link: OG image, title, site name, favicon.
- Image or photo, and a GIF.
- Plain text note, and a longer rich text note.
- Tweet or Threads post: avatar, text, handle.
- Spotify or SoundCloud song: cover art, title, artist.
- PDF or file: first-page thumbnail, page count, size.
- Color swatch (hex), and a code snippet.
- Map pin or place, and a to-do checklist.
- A voice memo with a waveform.

Invent all the content (fictional people, places and titles; draw every
thumbnail and cover yourself with CSS, SVG or gradients). Use generic
service glyphs, not real brand logos.

## Required frames (one Doop frame each)

1. `Brand`: a fun logo mark, a wordmark and an icon for Nook, plus the
   palette and type.
2. `1 Canvas — messy` (1440 x 900): a lived-in canvas with 12+ items at
   different sizes, overlaps, rotation if your direction uses it, and
   groups. Show the minimal chrome: how you add, search and see where you
   are.
3. `2 Drop moment` (1440 x 900): a file or URL dragged in mid-air, the drop
   target, and the item "landing" (show the before and after or a motion
   note).
4. `3 Open item` (1440 x 900): one item opened big (the video playing, or a
   link preview with notes), with the canvas still visible behind.
5. `4 Empty canvas` (1440 x 900): the first visit. Make the invitation to
   drop or paste the first thing funny and inviting, with no tour.
6. `5 Phone` (390 x 844): the same messy canvas on a phone, plus how you
   add from the share sheet or paste.
7. `6 Motion` : a frame that explains the key motion and sound ideas
   (landing, picking up, wobble, delete) as annotated stills.

## Tool: Doop (required)

Design in Doop, a live design canvas. The owner watches you build.

- Reach Doop through the Executor MCP server `executor-forsvn`: call
  `tools["doop-design"].<tool>` with
  `accountId: "acc_7fb691b2-a970-4b40-8503-ea5a16581367"` and the tool
  arguments under `input`. Use `search` or `describe` to get exact
  signatures before you call a tool.
- Before any other Doop call, call `get_guide` with topic
  `doop-instructions`, and follow it.
- Canvas: `qIBxSW5sOx` ("Nook"). Work only on the page ID in your task. Do
  not edit or delete other pages or frames.
- Set `agent_name` to "Astra <NN-slug>" on every call.
- Stream each frame with `append_frame_html`. After each frame, call
  `get_frame_screenshot`, look at the result, and fix overflow, clipping,
  contrast and spacing. Repeat until the frame is polished.
- If Doop is not reachable, stop and report the exact error. Do not fall
  back to local files.

## Constraints

- Real craft: real hierarchy, real typography, deliberate composition.
  Fun is not the same as random. Every direction must still feel premium.
- Load fonts only from Google Fonts. Use no external images. Use inline SVG
  and CSS for all art.
- When you finish, save a local copy: write the HTML of each frame
  (`get_frame`) to design/directions/<NN-slug>/<frame-name>.html. Also
  write design/directions/<NN-slug>/NOTES.md (at most 150 words): the
  direction, type and color, why it fits Nook, how it scales to 200 items,
  weak spots, and the frame IDs.
- Do not edit files outside your own folder. Do not commit, switch
  branches, stash, reset or push. Seven other workers share this checkout.
