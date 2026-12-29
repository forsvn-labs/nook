# Anatomy

A Bun and React single-page app, served as static files by a Cloudflare Worker. An optional Convex backend exists in source but is not live.

## Stack

- App: Bun 1.3, React 19, TypeScript 5, Tailwind CSS 4, Radix 1, Tiptap 3, Zustand 5. Manifest: `app/package.json`.
- Guest data: IndexedDB holds cards and media bytes. A synchronous journal recovers the latest editor input after a reload.
- Optional backend: Convex 1 for accounts, sync, and media; Better Auth 1 for magic-link and Google sessions; Resend for email. See `app/convex/README.md`.
- Hosting: Cloudflare Workers Static Assets, Worker `nook`, assets-only (`app/wrangler.jsonc`). The Vercel project stays as a rollback.
- Checks: Bun, `tsc`, Oxlint, [Tear properties and canvas model](../docs/themes.md#verify-from-app), and Playwright in Chromium, Firefox, and WebKit.
- Local CI: `bun run ci` from `app/` runs every GitHub review check on this Mac in about 2.5 min. Firefox runs in the Linux Playwright image through Docker, because Playwright's Firefox does not start on recent macOS. Use it before a push. GitHub runs the same checks free because the repository is public.
- CI jobs: [the workflow](../.github/workflows/review-checks.yml) runs every check on Linux. [`shards.ts`](../scripts/ci/shards.ts) splits browser tests by recorded time. After a green run on `main`, run `bun scripts/ci/shards.ts record` to refresh the times. When you change the Playwright version, change it in the workflow cache keys too.

Lock inventory: [app/bun.lock](../app/bun.lock). CI pins Bun 1.4.3. Use the ranges in
[app/package.json](../app/package.json) for dependencies.

### Runtime and services

| ID                               | Version | Job                                            | Source                                             |
| -------------------------------- | ------- | ---------------------------------------------- | -------------------------------------------------- |
| `runtime:bun`                    | 1.4     | Run dev server, build, tests and scripts       | [CI](../.github/workflows/review-checks.yml)       |
| `manager:bun`                    | 1.4     | Install the locked packages                    | [CI](../.github/workflows/review-checks.yml)       |
| `service:cloudflare-workers`     | managed | Serve the app as Worker `nook`                 | [Worker](../app/wrangler.jsonc)                    |
| `service:cloudflare-assets`      | managed | Deliver the static build                       | [Worker](../app/wrangler.jsonc)                    |
| `service:vercel`                 | managed | Rollback host                                  | [Config](../app/vercel.json)                       |
| `service:drive`                  | managed | Hold original files                            | [Binary](BINARY.md#hq-forsvn-nook)                 |
| `service:doop`                   | managed | Hold brand and theme frames                    | [Binary](BINARY.md#nook)                           |
| `service:github`                 | managed | Store source and run review checks             | [Workflow](../.github/workflows/review-checks.yml) |
| `cli:portless`                   | managed | Serve `https://nook-web.localhost` in dev      | [Scripts](../app/package.json)                     |
| `cli:git`                        | managed | Install hooks and read history                 | [Scripts](../app/package.json)                     |
| `cli:tear`                       | 0.3     | Run the canvas model test                      | [Scripts](../app/package.json)                     |
| `cli:mkdir`                      | managed | Create the browser report folder               | [Workflow](../.github/workflows/review-checks.yml) |
| `action:actions/checkout`        | 4       | Fetch the revision under test                  | [Workflow](../.github/workflows/review-checks.yml) |
| `action:oven-sh/setup-bun`       | 2       | Install Bun 1.4.3                              | [Workflow](../.github/workflows/review-checks.yml) |
| `action:actions/cache`           | 4       | Reuse packages and browsers                    | [Workflow](../.github/workflows/review-checks.yml) |
| `action:actions/upload-artifact` | 4       | Keep failed browser reports                    | [Workflow](../.github/workflows/review-checks.yml) |
| `cli:bash`                       | managed | Run the WebKit package script                  | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:apt-get`                    | managed | Download and install the WebKit packages       | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:dpkg`                       | managed | List the files of each new package             | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:dpkg-query`                 | managed | List the installed packages                    | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:ldconfig`                   | managed | Refresh the shared library cache               | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:tar`                        | managed | Pack and unpack the package files              | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:zstd`                       | managed | Compress the package archive                   | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:timeout`                    | managed | Stop a package download that hangs             | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:comm`                       | managed | Find the packages that the install added       | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:sort`                       | managed | Sort package and file lists                    | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:grep`                       | managed | Leave out documents and compilers              | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:sed`                        | managed | Read package names from Playwright             | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:touch`                      | managed | Mark the time before the install               | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:sleep`                      | managed | Separate that mark from the install            | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:rm`                         | managed | Delete temporary lists                         | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:du`                         | managed | Print the archive size                         | [WebKit packages](../scripts/ci/webkit-libs.sh)    |
| `cli:webkit-libs.sh`             | managed | Restore WebKit's Linux packages from the cache | [Workflow](../.github/workflows/review-checks.yml) |
| `action:actions/cache/restore`   | 4       | Restore the WebKit browser and packages        | [Workflow](../.github/workflows/review-checks.yml) |
| `action:actions/cache/save`      | 4       | Save the WebKit browser and packages           | [Workflow](../.github/workflows/review-checks.yml) |

### Packages

| ID                                  | Version             | Job                                              | Source                          |
| ----------------------------------- | ------------------- | ------------------------------------------------ | ------------------------------- |
| `npm:@convex-dev/better-auth`       | 0.13                | Bridge Better Auth to Convex                     | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-context-menu`  | 2                   | Open card context menus                          | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-dialog`        | 1                   | Open dialogs and sheets                          | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-dropdown-menu` | 2                   | Open dropdown menus                              | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-menubar`       | 1                   | Draw the board menu bar                          | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-popover`       | 1                   | Open the theme picker and popovers               | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-scroll-area`   | 1                   | Scroll long panels                               | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-separator`     | 1                   | Divide menu groups                               | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-slot`          | 1                   | Compose button elements                          | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-tabs`          | 1                   | Switch panel tabs                                | [Manifest](../app/package.json) |
| `npm:@radix-ui/react-tooltip`       | 1                   | Show control tooltips                            | [Manifest](../app/package.json) |
| `npm:@tabler/icons-react`           | 3                   | Draw control icons                               | [Manifest](../app/package.json) |
| `npm:@tiptap/extension-code-block`  | 3                   | Keep Mermaid source editable in code blocks      | [Manifest](../app/package.json) |
| `npm:@tiptap/extension-placeholder` | 3                   | Show empty note hints                            | [Manifest](../app/package.json) |
| `npm:@tiptap/extension-table`       | 3                   | Edit rows and cells in notes                     | [Manifest](../app/package.json) |
| `npm:@tiptap/extension-task-item`   | 3                   | Edit task items in notes                         | [Manifest](../app/package.json) |
| `npm:@tiptap/extension-task-list`   | 3                   | Edit task lists in notes                         | [Manifest](../app/package.json) |
| `npm:@tiptap/extension-typography`  | 3                   | Apply smart punctuation                          | [Manifest](../app/package.json) |
| `npm:@tiptap/pm`                    | 3                   | Supply the ProseMirror core                      | [Manifest](../app/package.json) |
| `npm:@tiptap/react`                 | 3                   | Mount the note editor                            | [Manifest](../app/package.json) |
| `npm:@tiptap/starter-kit`           | 3                   | Supply basic rich-text marks                     | [Manifest](../app/package.json) |
| `npm:better-auth`                   | 1                   | Run magic-link and Google sessions (backend off) | [Manifest](../app/package.json) |
| `npm:bun-plugin-tailwind`           | 0.1                 | Compile Tailwind in Bun builds                   | [Manifest](../app/package.json) |
| `npm:class-variance-authority`      | 0.7                 | Define component variants                        | [Manifest](../app/package.json) |
| `npm:clsx`                          | 2                   | Join class names                                 | [Manifest](../app/package.json) |
| `npm:cmdk`                          | 1                   | Run the command palette                          | [Manifest](../app/package.json) |
| `npm:convex`                        | 1                   | Optional backend client and functions            | [Manifest](../app/package.json) |
| `npm:markdown-it`                   | 14                  | Parse pasted Markdown and pipe tables            | [Manifest](../app/package.json) |
| `npm:mermaid`                       | 13                  | Draw diagrams in the browser on demand           | [Manifest](../app/package.json) |
| `npm:motion`                        | 13                  | Animate landing and lift                         | [Manifest](../app/package.json) |
| `npm:pdfjs-dist`                    | 6.5.438             | Draw PDF thumbnails on demand                    | [Manifest](../app/package.json) |
| `npm:react`                         | 19                  | Render UI components                             | [Manifest](../app/package.json) |
| `npm:react-dom`                     | 19                  | Render into the browser                          | [Manifest](../app/package.json) |
| `npm:sonner`                        | 2                   | Show toasts with undo                            | [Manifest](../app/package.json) |
| `npm:tailwind-merge`                | 3                   | Merge Tailwind classes                           | [Manifest](../app/package.json) |
| `npm:tailwindcss`                   | 4                   | Style the app                                    | [Manifest](../app/package.json) |
| `npm:tw-animate-css`                | 1                   | Supply enter and exit animations                 | [Manifest](../app/package.json) |
| `npm:zustand`                       | 5                   | Hold board state                                 | [Manifest](../app/package.json) |
| `npm:@anomaly/tear`                 | 0.3                 | Run property and canvas model tests              | [Manifest](../app/package.json) |
| `npm:@axe-core/playwright`          | 4.11.1              | Check accessibility in browser tests             | [Manifest](../app/package.json) |
| `npm:@oxlint/plugins`               | 1.81.0              | Run project lint rules                           | [Manifest](../app/package.json) |
| `npm:@playwright/test`              | 1.64.0              | Drive browser tests                              | [Manifest](../app/package.json) |
| `npm:@types/bun`                    | 1                   | Check Bun calls                                  | [Manifest](../app/package.json) |
| `npm:@types/markdown-it`            | 14                  | Check Markdown renderer types                    | [Manifest](../app/package.json) |
| `npm:@types/react`                  | 19                  | Check components                                 | [Manifest](../app/package.json) |
| `npm:@types/react-dom`              | 19                  | Check DOM rendering                              | [Manifest](../app/package.json) |
| `npm:bun`                           | 1.4.3               | Pin the Bun version for tools                    | [Manifest](../app/package.json) |
| `npm:convex-test`                   | 0.0.38              | Test backend functions                           | [Manifest](../app/package.json) |
| `npm:fake-indexeddb`                | 6                   | Test guest storage without a browser             | [Manifest](../app/package.json) |
| `npm:happy-dom`                     | 21                  | Supply a DOM to unit tests                       | [Manifest](../app/package.json) |
| `npm:oxfmt`                         | 0.78.0              | Format source                                    | [Manifest](../app/package.json) |
| `npm:oxlint`                        | 1.81.0              | Lint source                                      | [Manifest](../app/package.json) |
| `npm:tsrs`                          | 0.25.0-ts7.1.0-beta | Run the fast local type check                    | [Manifest](../app/package.json) |
| `npm:typescript`                    | 5.9.3               | Check types (reference)                          | [Manifest](../app/package.json) |

## Map

- `app/src/components/`: canvas, typed cards, note editor, auth, and pages.
- [Note bodies](../app/src/components/notes/note-body.ts) recover older pipe tables and split Mermaid blocks. [The renderer](../app/src/components/notes/mermaid.ts) makes local images for cards and the editor. Storage keeps the code.
- `app/src/themes/`: [board themes](../docs/themes.md), registry, local preferences and derived preview types. PDF.js loads on demand for PDF thumbnails.
- `app/src/lib/ingest/`: the clipboard and file contract (MIME maps, size caps, drafts).
- `app/src/lib/guest-*.ts`: guest storage, cross-tab refresh, and media bytes.
- `app/src/lib/board-pack.ts`: `.nook.json` import and export.
- `app/shared/plans.ts`: board and card limits, shared by app and backend.
- `app/convex/`: optional backend. Read `schema.ts` and its README first.
- `app/e2e/`, `app/src/__tests__/`, `app/fixtures/`: browser, unit, and backend fixtures.
- `app/src/lib/canvas-*.ts`: camera, geometry, hotkeys and undo history. No React.
- `app/tools/`: theme screenshots, icons, startup, export, and import measurements; the disposable backend runner.
- `ops/`: marketing and operations work.
- `docs/reviews/`: dated release evidence and measurements.
- `docs/state-machines.md`: capture, geometry, and delete/undo lifecycles.

## How it connects

```mermaid
flowchart LR
  Input["Paste or drop"] --> Ingest["Typed card<br>src/lib/ingest/"]
  Ingest --> Store["Board state<br>src/lib/guest-store.ts"]
  Store --> IDB[("IndexedDB: cards, media bytes<br>src/lib/guest-database.ts")]
  Store --> Pack["Board download<br>src/lib/board-pack.ts"]
  Store -. "BUN_PUBLIC_CONVEX_URL set" .-> Convex[("Convex + Better Auth<br>app/convex/")]
```

Guest writes go to IndexedDB in one transaction and refresh other tabs. Production builds
leave `BUN_PUBLIC_CONVEX_URL` unset, so the Convex path is off.

## Run

From `app/`:

- Install: `bun install --frozen-lockfile`
- Dev: `bun run dev:app` (guest canvas, port 3002, no credentials). `bun run dev` uses portless at `https://nook-web.localhost`.
- Test: `bun run verify`, then `bun run build`, `bun run test:model` and `bun run test:e2e`.
- Backend test: `bun tools/run-local-backend.ts` starts a disposable Convex backend. Local only.
- Ship: a merge to `main` deploys through Cloudflare Workers Builds (root `/app`, `bun run build`, `npx wrangler deploy`). Other branches upload preview versions. Manual fallback: `bun run build`, then `bunx wrangler deploy`. Check both hosts after a release.

## Sources

- Drive folder [HQ/FORSVN/nook](BINARY.md#hq-forsvn-nook): empty since the 2026-12-02 cleanup; the key stays for new originals. Access: Hung's personal Google account.
- Doop canvas [Nook](BINARY.md#nook) (Executor `executor-forsvn`, app `doop-design`): brand and marketing designs. Tokens and judgment live in [DESIGN.md](DESIGN.md) and [DESIGN.md#taste-and-rationale](DESIGN.md#taste-and-rationale).
- Hosts: [nook.forsvn.com](https://nook.forsvn.com) and [nook.levinhhungg.workers.dev](https://nook.levinhhungg.workers.dev). Access: the Cloudflare account that owns Worker `nook`.
- Cloudflare API token: vault credential. It allows deploy and DNS read only.
- Drive path lookup: `python3 drive_projects.py forsvn/nook` in the private `hungv47/tools` repo.

## Gotchas

- The vault Cloudflare token cannot change routes or domains. Use the Cloudflare dashboard.
- Workers Builds settings live in the dashboard (Worker `nook` → Settings → Builds). The vault token cannot read or change them.
- `app/src/index.tsx` (Bun server) runs only in development. It never runs on Cloudflare.
- Passing tests or a merged commit is not a release. Confirm both live hosts.
- Fetch-guard tests use literal hosts. They do not prove DNS-rebinding or egress safety. Review this before a live backend.
- Local Playwright uses installed Google Chrome. CI installs Chromium, Firefox, and WebKit first.

## Accounts

Use these role aliases to request access. The last column gives credential
names only. Keep values in the operator's vault.

| Alias          | Service ID                   | Environment | Owner and role          | Access route                                | Credential name                                  |
| -------------- | ---------------------------- | ----------- | ----------------------- | ------------------------------------------- | ------------------------------------------------ |
| edge           | `service:cloudflare-workers` | Production  | Hung, release           | Cloudflare dashboard or Wrangler            | Vault Cloudflare API token (deploy and DNS read) |
| assets         | `service:cloudflare-assets`  | Production  | Hung, release           | Wrangler assets directory                   | Vault Cloudflare API token                       |
| rollback       | `service:vercel`             | Rollback    | Hung, owner             | Vercel dashboard                            | Vercel login                                     |
| product-drive  | `service:drive`              | Originals   | Hung, file steward      | Executor Google Drive                       | Hung's personal Google account                   |
| product-design | `service:doop`               | Design      | Hung, canvas editor     | Executor `doop-design` on `executor-forsvn` | Doop authorization                               |
| ci             | `service:github`             | CI          | Repository, read source | GitHub Actions                              | `GITHUB_TOKEN`                                   |

## Detection notes

| Source                                          | Token        | Mapped ID or non-tool | Reason                                           |
| ----------------------------------------------- | ------------ | --------------------- | ------------------------------------------------ |
| [WebKit packages](../scripts/ci/webkit-libs.sh) | `fontconfig` | `non-tool`            | Folder name in the `/var/cache/fontconfig` path. |
