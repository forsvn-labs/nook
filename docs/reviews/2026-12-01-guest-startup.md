# Time to the first pasted card

On 2026-12-01, the guest board showed its first pasted card **142.4 ms sooner**
in a local mobile simulation. The experiment set a 100 ms target before testing.

| Measure | Original build | With module preloads |
| --- | ---: | ---: |
| Median time from navigation to first pasted card | 2,047.5 ms | 1,905.1 ms |
| Median first contentful paint | 1,932 ms | 1,796 ms |
| JavaScript requests per visit | 16 | 16 |
| Compressed JavaScript per visit | 171,449 bytes | 171,449 bytes |
| Compressed HTML per visit | 1,161 bytes | 1,279 bytes |

## What changed

The live homepage on December 1 referenced a single JavaScript entry. Its
185,623 bytes matched the release file. The browser had to read that file to
discover 15 static imports. The build now lists those imports in the HTML so
the browser can fetch them with the entry. The editor and other optional
modules still load on demand. Reverting the build change restores the original
request order.

## Reproduce

From `app/`, use Bun 1.3.11, Node, Chrome and OpenSSL.

```sh
bun install --frozen-lockfile
BUN_PUBLIC_CONVEX_URL='' BUN_PUBLIC_CONVEX_SITE_URL='' bun run build
node tools/measure-startup.mjs
```

The command compares the built page with a copy that omits the preload links.
That copy matched the original HTML from `e041aa6` byte for byte. The scripts,
styles and fonts matched across builds. The local HTTPS server used HTTP/2 and
Brotli. Chrome 158.0.8127.38 emulated a Pixel 7 with 150 ms latency, 1.6 Mbps
download, 750 kbps upload and 4× CPU slowdown.

After one warmup pair, the runner alternated order across 16 pairs. Each visit
used a fresh browser context with the HTTP cache disabled. The runner sent a
text paste as soon as the canvas accepted it and timed the first frame after
the card appeared in the viewport. Each of the 32 measured visits restored
exactly one card with the same text after reload.

The candidate was faster in 15 of 16 pairs. These are the first-paste times in
milliseconds, in pair order.

```text
Original   2046.4 1964.8 1970.2 2011.9 2029.6 2108.1 2066.3 2002.1 2315.8 2040.6 2048.6 2044.5 2115.0 2205.4 2106.5 2137.3
Candidate  1837.5 1958.3 1934.9 1854.2 2058.7 1874.7 1811.0 1843.6 1977.2 1921.9 1870.0 1958.0 1888.3 2140.0 2078.7 1844.8
```

Cached visits, physical devices and production user timing are outside this
measurement.

## Board checks

Run `bun run check` and `bun run test:e2e` from `app/` after building. The
new build test found zero of the 15 required hints in the original HTML.
The candidate passed type checking, linting and all 258 unit and integration
tests. Across the browser suite, 103 cases passed and nine existing cases
were skipped.

| Browser project | Passed | Where it ran |
| --- | ---: | --- |
| Desktop Chrome | 43 | Mac |
| Mobile Chrome | 36 | Mac, Pixel 7 emulation |
| WebKit | 12 | Mac |
| Firefox | 12 | Disposable local Linux VM, Playwright 1.64.0 Noble image |

On the Mac, Firefox exited with `Could not find profile folder` before it opened
Nook. The same 12 cases passed on Linux with
`CI=true bun run test:e2e --project=firefox`.
