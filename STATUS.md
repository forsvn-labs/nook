# Nook status

Updated 2026-10-23. [PR #6](https://github.com/forsvn-labs/nook/pull/6)
records the merged commit, deployment, CI, and read-only live verification.
The [dated review](docs/reviews/2026-10-22.md) preserves the implementation
checks and pre-release limits.

## Shipped

The guest-only build from `a0c1166d3da6047c05b19f6f2b72e189f927bc83`
is live at [nook.forsvn.com](https://nook.forsvn.com).
Worker version `d5afc931-6f36-478e-bc2c-65f232d62b63` receives 100% traffic.
It includes draft persistence, portable-board validation, safe PDF previews,
mapped-IP fetch guards, cancellation, image activation, and metadata fixes.

Final PR-head CI passed typecheck, lint, 209 unit/integration tests,
the guest build, and 30 desktop/mobile browser cases. Release verification
matched 55 non-HTML assets and seven HTML routes, passed 12 desktop/mobile
checks, and exercised the secondary hostname. No production data was written.
Exporting 50 text cards opens the media database zero times instead of 50.
Timing samples do not support a reliable latency improvement.

## Blocked and unverified

Production has no Convex backend. Authentication, real-session ownership,
cross-device sync, guest migration, signed-in media transfer, and cloud
retry remain unverified against an authorized fixture backend.

The optional automatic Workers Builds integration still fails. The
successful manual release does not repair it. Its cause is unknown;
a build-metadata read was denied with HTTP 403.

Physical devices, Safari/Firefox, native screen readers, complete
drag/resize alternatives, DNS rebinding, and crashes without lifecycle
events remain outside the recorded coverage.

## Planned and next steps

1. Diagnose the optional build integration through its authorized owner.
2. Provision an authorized fixture backend before testing signed-in paths
   or enabling them on the live host.
3. Rehearse the existing guest flows on physical devices and assistive tools.

New collaboration or complete offline behavior requires a separate product
decision. No implementation is claimed for those plans.
