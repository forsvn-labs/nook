import { expect } from "bun:test";
import { gen, property } from "@anomaly/tear/pbt";
import { propTest } from "@anomaly/tear/pbt/bun";
import { acquirePdfWorker } from "../components/cards/pdf-workers";

propTest(
  "PDF workers live until their last preview finishes, in any order",
  { seed: 4222, maxRuns: 100 },
  property(gen.array(gen.int({ min: 0, max: 49 }), { maxLength: 50 }), async (order) => {
    const pending = Array.from({ length: order.length }, () => acquirePdfWorker());
    try {
      const workers = new Set(pending.map((job) => job.worker));
      await Promise.all([...workers].map((worker) => worker.promise));
      expect(workers.size, "worker limit").toBeLessThanOrEqual(4);
      for (const index of order) {
        const [done] = pending.splice(index % pending.length, 1);
        done.release();
        done.release(); // Render completion and unmount can both request cleanup.
        const stillNeeded = pending.some((job) => job.worker === done.worker);
        expect(done.worker.destroyed, "last preview releases worker").toBe(!stillNeeded);
      }
    } finally {
      for (const job of pending) job.release();
    }
  }).example([[0, 1, 2, 3, 4]]),
);
