# Native typecheck comparison — 2026-11-16

This change replaces the CI typecheck command with native `bun check` and adds
`bun run typecheck:local` using pinned tsrs. It does not select fewer files.
Run `bun run verify` for types, lint, and unit tests. The old `check` script
must be renamed because it shadows Bun's built-in command.

## Before and after on this Mac

| Tool                              | Three clean-project samples, seconds |  Median |
| --------------------------------- | ------------------------------------ | ------: |
| TypeScript 5.9.3 (`tsc --noEmit`) | 110.494, 113.776, 85.693             | 110.494 |
| Bun 1.4.3 native check            | 8.567, 3.509, 3.241                  |   3.509 |
| tsrs 0.25.0-ts7.1.0-beta          | 5.656, 2.845, 2.982                  |   2.982 |

These are local wall-clock samples on a shared, busy Mac, not CI p50/p95.
The first native samples overlap other validation work. Preserve them; do not
claim an under-five-second tail or under-nine-second hook from these results.
CI comparison needs a new Linux run. The baseline CI combines types, lint,
and unit tests in one 14-second median step, so it has no separate historical
compiler timing.

## Compatibility and failure probes

The original config fails before native checking: `baseUrl` was removed in
TypeScript 7. Remove it; the existing `./src/*` paths already work without it.
Set `strict: false` and `noUncheckedSideEffectImports: false` explicitly to
preserve TypeScript 5.9's existing defaults, not to suppress newly failing
checks that the old configuration enforced. Raising strictness is separate work.
Both clean-project checks pass. Native Bun reports 163 checked project files.

A temporary TSX file imported `NoteData` and the `@/lib/utils` alias and injected:
missing export, string assigned to number, incomplete NoteData, invalid JSX
aria-label, missing property, and a value assigned to never. All three tools
failed and reported the same six diagnostic codes and locations. TSC took
104.259 seconds; Bun 4.147; tsrs 4.531 (including command startup).

Misses observed in this corpus: none. This finite probe is not proof of complete
compiler equivalence. The new defaults also expose six existing strict/asset
errors; this migration preserves the old policy rather than claiming those
errors are fixed. The old TypeScript dependency is retained only as the explicit
`typecheck:reference` compatibility oracle, not the CI checker. tsrs is a beta;
CI uses native Bun, and neither checker uses a fast/relaxed mode.

The Tailwind plugin's peer dependency pins an executable Bun 1.3.11 inside
node_modules. It shadowed the host Bun inside scripts and failed native checking.
Pin the direct Bun dependency and setup-bun to 1.4.3 together. No manual symlinks.

## Validation

- Native Bun and tsrs full-project checks pass.
- All six deliberate compiler errors detected by all three checkers.
- Random order: `bun test --randomize --seed 20261116` — 257 passes,
  553 assertions, zero failures.
- Existing oxlint and production build pass.
- No ESLint or Prettier dependency exists to remove.

Sources: [Bun's TypeScript 5 migration and script shadowing](https://bun.com/docs/runtime/check),
[tsrs compatibility limits](https://github.com/oxc-project/tsrs/blob/main/docs/COMPATIBILITY.md).
