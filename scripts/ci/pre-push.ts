import { execFileSync, spawn } from "node:child_process";
import { resolve } from "node:path";

export function parseRefs(input: string) {
  return input
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const fields = line.trim().split(/\s+/);
      const [localRef, local, remoteRef, remote] = fields;
      if (
        fields.length !== 4 ||
        !/^[a-f0-9]{40}$/.test(local ?? "") ||
        !/^[a-f0-9]{40}$/.test(remote ?? "")
      ) {
        throw new Error("Invalid pre-push ref input");
      }
      return { localRef: localRef!, local: local!, remoteRef: remoteRef!, remote: remote! };
    })
    .filter((ref) => !/^0+$/.test(ref.local));
}

export const splitPaths = (input: string) => input.split("\0").filter(Boolean);
export function checkKinds(paths: string[]) {
  return {
    app: paths.some((p) => p.startsWith("app/")),
    scripts: paths.some((p) => p.startsWith("scripts/")),
  };
}

if (import.meta.main) {
  const started = performance.now();
  const root = resolve(import.meta.dir, "../..");
  const remaining = () => {
    const time = 9_000 - (performance.now() - started);
    if (time <= 0) throw new Error("Pre-push exceeded its 9-second budget");
    return Math.ceil(time);
  };
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8", timeout: remaining() });
  const refs = parseRefs(await Bun.stdin.text());
  if (!refs.length) process.exit(0);
  // Checking a different or dirty checkout would validate code other than the push.
  const head = git("rev-parse", "HEAD").trim();
  if (refs.some((ref) => ref.local !== head))
    throw new Error("Check out the exact commit being pushed before validating it");
  git("diff", "--quiet");
  git("diff", "--cached", "--quiet");
  if (git("ls-files", "--others", "--exclude-standard").trim())
    throw new Error("Commit or remove untracked files before pre-push validation");
  const paths = new Set<string>();
  for (const ref of refs) {
    const base = /^0+$/.test(ref.remote)
      ? git("merge-base", head, `refs/remotes/${Bun.argv[2] ?? "origin"}/main`).trim()
      : ref.remote;
    // Missing base commits fail; fetch them explicitly instead of checking an empty diff.
    for (const path of splitPaths(git("diff", "--name-only", "-z", base, ref.local)))
      paths.add(path);
  }
  const changed = [...paths];
  const existing = (
    await Promise.all(
      changed.map(async (path) => ((await Bun.file(resolve(root, path)).exists()) ? path : null)),
    )
  ).filter((path): path is string => path !== null);
  const kinds = checkKinds(changed);
  const commands: string[][] = [];
  const format = existing.filter((path) =>
    /\.(?:[cm]?[jt]sx?|jsonc?|css|html|md|ya?ml)$/.test(path),
  );
  const lint = existing.filter((path) => /\.[cm]?[jt]sx?$/.test(path));
  if (format.length)
    commands.push([
      resolve(root, "app/node_modules/.bin/oxfmt"),
      "--check",
      ...format.map((p) => resolve(root, p)),
    ]);
  if (lint.length)
    commands.push([
      resolve(root, "app/node_modules/.bin/oxlint"),
      "--max-warnings",
      "0",
      ...lint.map((p) => resolve(root, p)),
    ]);
  // Full consumer checks are still under the local target and catch deleted exports.
  if (kinds.app)
    commands.push([resolve(root, "app/node_modules/.bin/tsrs"), "--noEmit", "-p", "tsconfig.json"]);
  if (kinds.scripts)
    commands.push([
      resolve(root, "app/node_modules/.bin/tsrs"),
      "--noEmit",
      "-p",
      "../scripts/tsconfig.json",
    ]);
  const results = await Promise.all(
    commands.map(
      (command) =>
        new Promise<number>((done) => {
          const child = spawn(command[0]!, command.slice(1), {
            cwd: resolve(root, "app"),
            stdio: "inherit",
            detached: true,
          });
          const timer = setTimeout(() => {
            console.error("Pre-push exceeded its 9-second budget");
            if (child.pid) process.kill(-child.pid, "SIGTERM");
          }, remaining());
          child.on("error", (error) => {
            clearTimeout(timer);
            console.error(error);
            done(1);
          });
          child.on("exit", (code) => {
            clearTimeout(timer);
            done(code ?? 1);
          });
        }),
    ),
  );
  const seconds = (performance.now() - started) / 1000;
  console.log(`Pre-push: ${changed.length} changed paths, ${seconds.toFixed(2)} seconds`);
  process.exit(results.some((code) => code !== 0) || seconds >= 9 ? 1 : 0);
}
