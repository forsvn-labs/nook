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

Before the December 1 release, the live homepage referenced a single JavaScript entry. Its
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

## Release

The guest regression suite passed on `4ed8373`, with 103 browser tests passing
and nine existing skips on Linux. GitHub merged the change as `89d80d6`.
The optional Cloudflare automatic build failed. Hung approved manual deployment
after the board suite passed. [PR #31](https://github.com/forsvn-labs/nook/pull/31) · [Linux job](https://github.com/forsvn-labs/nook/actions/runs/46675456093/job/142741924974).

Bun 1.3.11 rebuilt the merged source in guest mode. All 57 files matched the
benchmarked build byte for byte. Wrangler 4.160.0 uploaded one changed asset,
`/index.html`. At 15:32 UTC on December 1, Worker version
`4acb0b9e-e91e-4888-9264-489c692ed891` received 100% of traffic in deployment
`edcf3d21-e6c0-4ca0-ae3f-c102e531426d`. The previous production version was
`191f0b31-ac86-4492-9680-4b86159df0b3`.

On each public host, both `/` and `/home` served the entry script and all 15
preload links from the merged build. In a fresh Chrome mobile-emulation context,
the board made 16 distinct script requests, reported zero page errors, and
restored exactly one card with the pasted text after reload.
[Primary host](https://nook.forsvn.com/) · [Workers host](https://nook.levinhhungg.workers.dev/).

<details>
<summary>Repeat the live check</summary>

Run in Bash with `agent-browser` and Python 3. The check uses a fresh browser
profile and removes it on exit.

```bash
(
  set -eu
  profile=$(mktemp -d)
  session="nook-startup-$$-$(date +%s)"
  ab() { agent-browser --session "$session" "$@"; }
  trap 'ab close >/dev/null 2>&1 || true; rm -rf "$profile"' EXIT
  ab --profile "$profile" open about:blank >/dev/null
  for host in nook.forsvn.com nook.levinhhungg.workers.dev; do
    ab open "https://$host"
    ab wait '[aria-label="Cards canvas"]'
    ab eval --stdin <<'JS'
(async () => {
  function files(doc) {
    const entry = doc.querySelector('script[type="module"][src]').getAttribute('src');
    const hints = Array.from(doc.querySelectorAll('link[rel="modulepreload"]'), link => link.getAttribute('href'));
    return [entry, ...hints].sort();
  }

  const expected = files(document);
  const requests = performance.getEntriesByType('resource')
    .map(entry => new URL(entry.name))
    .filter(url => url.origin === location.origin && /^\/chunk-.*\.js$/.test(url.pathname))
    .map(url => url.pathname).sort();
  if (expected.length !== 16 || new Set(expected).size !== 16 ||
      JSON.stringify(requests) !== JSON.stringify(expected)) throw Error('Unexpected script requests');

  const response = await fetch('/home');
  const home = new DOMParser().parseFromString(await response.text(), 'text/html');
  if (response.status !== 200 || JSON.stringify(files(home)) !== JSON.stringify(expected)) throw Error('Unexpected /home scripts');

  if (document.querySelector('[data-note-id]')) throw Error('Expected an empty guest board');
  const data = new DataTransfer();
  data.setData('text/plain', 'Nook release paste check');
  const event = new ClipboardEvent('paste', {clipboardData: data, bubbles: true, cancelable: true});
  if (document.querySelector('[aria-label="Cards canvas"]').dispatchEvent(event)) throw Error('Paste was not handled');
  return '15 preloads, 16 distinct script requests';
})()
JS
    ab wait --text 'Nook release paste check'
    ab reload
    ab wait --text 'Nook release paste check'
    ab eval --stdin <<'JS'
(() => {
  const cards = document.querySelectorAll('[data-note-id]');
  if (cards.length !== 1 || !cards[0].textContent.includes('Nook release paste check')) throw Error('Card recovery failed');
  return '1 pasted card recovered';
})()
JS
    ab errors --json | python3 -c 'import json, sys; assert json.load(sys.stdin)["data"]["errors"] == []; print("0 page errors")'
  done
)
```

Both hosts produced the following result.

```text
15 preloads, 16 distinct script requests
1 pasted card recovered
0 page errors
```

</details>
