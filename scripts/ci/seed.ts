export function seedFromRun(run: string): number {
  if (!/^\d+$/.test(run)) throw new Error("Expected a numeric Actions run ID");
  return Number(BigInt(run) % 0x100000000n);
}

if (import.meta.main) console.log(seedFromRun(process.argv[2] ?? ""));
