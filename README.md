# Nook

A free spatial pasteboard. Drop or paste content to make cards on a canvas.
The live guest product is [nook.forsvn.com](https://nook.forsvn.com).

## Quick start

1. Open [nook.forsvn.com](https://nook.forsvn.com). No account is needed.
2. Pick a board theme, then paste a link, an image or some text.
3. Right-click empty canvas and choose **download this nook** to keep a copy.

## Install

Needs [Bun](https://bun.sh) 1.4 or later.

```sh
cd app
bun install
bun run dev:app   # guest canvas on port 3002, no credentials
bun run ci        # every review check, about 2.5 min (Docker for Firefox)
```

## Explore

- [Features](.horsemen/FEATURES.md): what you can do and how.
- [Vision](.horsemen/VISION.md): users, outcomes, and boundaries.
- [Anatomy](.horsemen/ANATOMY.md): how it is built, run, and shipped.
- [Progress](.horsemen/PROGRESS.md): live state, blockers, and next steps.
- [Design](.horsemen/DESIGN.md), [original files](.horsemen/BINARY.md) and [release notes](CHANGELOG.md).

## Contributing

Read [AGENTS.md](AGENTS.md). Run `bun run ci` from `app/` and paste its table
into a pull request against `main`.

## License

The source is public to read. No license is granted: all rights reserved.
Ask the owner before reuse.
