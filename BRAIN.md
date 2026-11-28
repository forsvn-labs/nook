# Brain

Knowledge home: Google Drive, personal account, folder [HQ/FORSVN/nook](https://drive.google.com/drive/folders/1KEGgHtHbaWc852PsJwTwkUkuRhUfSgf4) · Confirmed: 2026-10-23 (routing only)

Visibility: private

Project key: `forsvn/nook`.

## Where knowledge lives

| Knowledge | Home | Access |
| --- | --- | --- |
| Rich knowledge, private discussion, research, original media, exports, verification captures | drive:HQ/FORSVN/nook | Existing authorized personal Google account |
| Code, required build assets, code-dependent source records | This repository | Git |
| Dated imported sources | `docs/context/` | Git; historical evidence |
| Implementation and release evidence | `docs/reviews/2026-10-22.md` and [PR #6](https://github.com/forsvn-labs/nook/pull/6) | Git, GitHub |
| Work tracking | [PROGRESS.md](PROGRESS.md) | Git |

## Retrieve

1. Open the Drive folder's `OPEN THIS.md` map for sources, resources,
   evidence, and archive routes.
2. Resolve the mounted folder with `python3 drive_projects.py forsvn/nook`
   in the private `tools` repository. Its `drive-projects.json` preserves the key.
3. Open the original. Archive material keeps its original truth date and
   does not establish current status.

## Save

- Keep rich knowledge and originals in Drive. Keep code, required build
  assets, fixture source, and code-dependent records in Git.
- Keep one editable original for each item. Update it before creating another.
- Application data keeps its existing store, mapped in [ANATOMY.md](ANATOMY.md).

## Key decisions

- 2026-10-23: Four root records adopted ([PR #7](https://github.com/forsvn-labs/nook/pull/7)).
- 2026-10-23: Guest-only release verified; the optional automatic build remained unresolved ([PR #6](https://github.com/forsvn-labs/nook/pull/6)).

## Access rules

- Account and scope: use the existing authorized personal Google account.
- Approved route: the existing Drive access or the mounted folder resolved
  through the private `tools` registry. Routing was checked on 2026-10-23
  against that registry, mounted folder IDs, and owner-side reconciliation.
- A URL or mounted read does not grant access or prove cloud sync. Verify
  the account before remote use. This migration does not recheck access.
- Cloudflare build-metadata access was denied on 2026-10-23 with HTTP 403,
  code 12004. The log endpoint was not attempted. Do not retry or route
  around the denial. Diagnosis waits for the authorized owner ([PR #6](https://github.com/forsvn-labs/nook/pull/6)).
- The recorded Cloudflare credential permits deploy and DNS read, not
  route or domain changes. Domain changes need the dashboard ([app/README.md](app/README.md)).

## Access problems

- Moved: search by title in the same knowledge home, then fix the link here
  or in ANATOMY.
- No access: report it. Do not switch accounts, providers, sharing,
  credentials, permissions, or settings. Continue independent work.

## Open questions

- The [Linear development project](https://linear.app/hungv47/project/nook-09a04a330d8e)
  is a retained link in `docs/context/discussion.md`, whose evidence review
  is dated 2026-10-05. Current access and content are unverified. Hung decides
  whether to use it. PROGRESS remains the current work record.

## Project records

- [BRAIN.md](BRAIN.md): knowledge map and access
- [VISION.md](VISION.md): direction and boundaries
- [PROGRESS.md](PROGRESS.md): current state and next steps
- [ANATOMY.md](ANATOMY.md): architecture and technology stack
- [DESIGN.md](DESIGN.md): visual standards
- [README.md](README.md): introduction and setup
- [CHANGELOG.md](CHANGELOG.md): verified delivery history
