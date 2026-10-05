# Nook vision

Nook gives ideas room to exist spatially. It is a calm, free web canvas where anything you drop
or paste — a URL, a picture, a file, a sentence — becomes a card that stays where you put it,
that you can copy or save as a file, that syncs across devices, and that avoids the structure
tax of a database or task manager.

## How we play

- Preserve the spatial canvas as the product, not a decorative view over lists.
- Keep the web product simple: boards, typed cards, paste and drop, grouping on the canvas,
  a portable board file, rich text, search, and reliable sync.
- Make limits clear and honest; do not manufacture an upgrade path.
- Keep the warm, quiet brand and avoid dashboard, glass, or productivity-guilt patterns.
- Protect user cards and authentication before adding surface area.

## Boundaries

Nook web has no paid tier, desktop upsell, OKRs, connections graph, offline file mode, or generic
workspace suite. The promise is "Room to think."

## Source map

- [app/src/index.tsx](app/src/index.tsx) is the Bun HTTP entrypoint.
- [app/src/frontend.tsx](app/src/frontend.tsx) mounts the React client.
- [app/convex/schema.ts](app/convex/schema.ts) contains the backend data schema.
- [app/shared/plans.ts](app/shared/plans.ts) contains the shared limits.
