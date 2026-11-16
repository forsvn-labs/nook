# Project context

Read [../AGENTS.md](../AGENTS.md) for the same project records and working rules.

## Test state and concurrency

- Unit tests use Bun's shared process, not Vitest. Do not add module isolation
  or reload the application to hide a state leak.
- Every test file must restore every global property descriptor, spy, mock,
  timer, event listener, DOM node, local-storage entry, and store value it changes.
  Use `afterEach` or `try/finally`, including when an assertion fails. Wait for
  pending writes before restoring storage. Do not leave background promises.
- IndexedDB fixtures must use a fresh `IDBFactory` per test. Browser fixtures
  use a fresh Playwright context per test, with separate storage. Do not share
  a persistent context, account, output file, or database across workers.
- Browser tests may run in any order and in parallel. The read-only preview
  server can be shared; mutable fixture state cannot. Use `testInfo.outputPath`
  for artifacts. Each CI job owns its backend process and database directory.
- Reproduce unit order with `bun test --randomize --seed <recorded-seed>`.
  Record the seed on failure. Never retry a failed test or extend its timeout
  to make CI green. Find and fix the state leak or timing defect.
- Browser worker count is capped at eight and at the available CPU count.
  Benchmark cores before adding shards. The current unit suite fits in one job.
