import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

declare global {
  interface Window {
    guestReceiver?: BroadcastChannel;
    fixture?: typeof import("./storage-entry");
    guestWrite?: Promise<unknown>;
    releaseGuestLock?: () => void;
    spaceWrite?: Promise<unknown>;
    releaseSpace?: () => void;
  }
}

test("independent tabs serialize 50 barrier races and retain commits after a tab ends", async ({
  context,
  page,
  browserName,
}, testInfo) => {
  test.skip(
    testInfo.project.name === "mobile",
    "Desktop engine authority checks; no physical device claim.",
  );
  test.setTimeout(90_000);
  const source = await readFile("test-results/storage-fixture.js", "utf8");
  await context.route("**/storage-fixture.js", (route) =>
    route.fulfill({ contentType: "application/javascript", body: source }),
  );
  const b = await context.newPage();
  await Promise.all([page.goto("/home"), b.goto("/home")]);
  const setup = async (p: typeof page) =>
    p.evaluate(async () => {
      // @ts-expect-error fixture module exists only in the disposable server
      window.fixture = await import("/storage-fixture.js");
    });
  await Promise.all([setup(page), setup(b)]);
  // Three browser calls per round: CI macOS WebKit takes about 100 ms per call.
  const arm = (p: typeof page, title: string, clear: boolean) =>
    p.evaluate(
      async ([title, clear]) => {
        if (clear) await window.fixture?.clearGuestNotes();
        window.guestWrite = new Promise<void>((release) => {
          window.releaseGuestLock = release;
        }).then(() =>
          window.fixture?.useGuestStore.getState().actions.createNote({
            boardId: "guest-board",
            title,
            color: "yellow",
            x: 0,
            y: 0,
            width: 240,
            height: 240,
            zIndex: 1,
          }),
        );
      },
      [title, clear] as const,
    );
  for (let i = 0; i < 50; i++) {
    // Both tabs are armed before either barrier opens.
    await Promise.all([arm(page, "A", true), arm(b, "B", false)]);
    // Open both barriers at once; each call then waits for its own write.
    await Promise.all(
      [page, b].map((p) =>
        p.evaluate(() => {
          window.releaseGuestLock?.();
          return window.guestWrite;
        }),
      ),
    );
    expect(
      await page.evaluate(() =>
        window.fixture
          .readGuestNotes()
          .then((notes: Array<{ title: string }>) => notes.map((n) => n.title).sort()),
      ),
    ).toEqual(["A", "B"]);
  }
  // Competing final-slot creates must yield one success, not 51 active cards.
  await page.evaluate(async () => {
    const f = window.fixture;
    await f.clearGuestNotes();
    for (let i = 0; i < 49; i++)
      await f.useGuestStore.getState().actions.createNote({
        boardId: "guest-board",
        title: "seed",
        color: "yellow",
        x: 0,
        y: 0,
        width: 240,
        height: 240,
        zIndex: 1,
      });
  });
  for (const p of [page, b])
    await p.evaluate(() => {
      window.guestWrite = new Promise<void>((release) => {
        window.releaseGuestLock = release;
      })
        .then(() =>
          window.fixture?.useGuestStore.getState().actions.createNote({
            boardId: "guest-board",
            title: "last",
            color: "yellow",
            x: 0,
            y: 0,
            width: 240,
            height: 240,
            zIndex: 1,
          }),
        )
        .then(
          () => "saved",
          () => "refused",
        );
    });
  await Promise.all([
    page.evaluate(() => window.releaseGuestLock?.()),
    b.evaluate(() => window.releaseGuestLock?.()),
  ]);
  expect(
    (
      await Promise.all([
        page.evaluate(() => window.guestWrite),
        b.evaluate(() => window.guestWrite),
      ])
    ).sort(),
  ).toEqual(["refused", "saved"]);
  // Kill a renderer without pagehide; the other tab and new renderer retain commits.
  if (browserName === "chromium") {
    const cdp = await context.newCDPSession(page);
    const crashed = page.waitForEvent("crash");
    void cdp.send("Page.crash").catch(() => {});
    await crashed;
  } else {
    // No CDP crash API on these engines: close is not a renderer-crash claim.
    await page.close();
  }
  await b.reload();
  expect(await b.locator("[data-note-id]").count()).toBe(0); // /home has no canvas
  await b.goto("/");
  await expect(b.locator("[data-note-id]")).toHaveCount(50);
});

test("support stays optional and uses the verified owner destination", async ({ page }) => {
  await page.goto("/home");
  const link = page.getByRole("link", { name: "support its maker on GitHub Sponsors" });
  await expect(link).toHaveAttribute("href", "https://github.com/sponsors/hungv47");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.getByText("Support is optional.", { exact: false })).toBeVisible();
});

test("simultaneous group and viewport snapshots stay board-scoped and cannot remove cards", async ({
  context,
  page,
}) => {
  const source = await readFile("test-results/storage-fixture.js", "utf8");
  await context.route("**/storage-fixture.js", (route) =>
    route.fulfill({ contentType: "application/javascript", body: source }),
  );
  const b = await context.newPage();
  for (const p of [page, b]) {
    await p.goto("/home");
    await p.evaluate(async () => {
      // @ts-expect-error test-only module served by the disposable server
      const f = (window.fixture = await import("/storage-fixture.js"));
      f.useGroupStore.getState().loadForBoard("guest-board");
      f.useCanvasStore.getState().loadForBoard("guest-board");
    });
  }
  for (const [p, title, x] of [
    [page, "A", 10],
    [b, "B", 20],
  ] as const) {
    await p.evaluate(
      ({ title, x }) => {
        const f = window.fixture;
        Object.assign(window, {
          spaceWrite: new Promise<void>((release) =>
            Object.assign(window, { releaseSpace: release }),
          ).then(async () => {
            await f.useGuestStore.getState().actions.createNote({
              boardId: "guest-board",
              title,
              color: "yellow",
              x: 0,
              y: 0,
              width: 240,
              height: 240,
              zIndex: 1,
            });
            f.useGroupStore
              .getState()
              .createGroup({ id: title, title, x, y: 0, width: 300, height: 300, noteIds: [] });
            f.useCanvasStore.getState().setCanvas({ panX: x, panY: x, zoom: 1 });
            f.flushStorageWrites();
          }),
        });
      },
      { title, x },
    );
  }
  await Promise.all([
    page.evaluate(() => window.releaseSpace?.()),
    b.evaluate(() => window.releaseSpace?.()),
  ]);
  await Promise.all([page.evaluate(() => window.spaceWrite), b.evaluate(() => window.spaceWrite)]);
  const result = await page.evaluate(async () => {
    const f = window.fixture;
    const notes = await f.readGuestNotes();
    const groups = f.readGroups("guest-board");
    const viewport = JSON.parse(localStorage.getItem("nook_canvas_guest-board")!);
    f.useGroupStore.getState().loadForBoard("other-board");
    f.useCanvasStore.getState().loadForBoard("other-board");
    return {
      titles: notes.map((n) => n.title).sort(),
      groups,
      viewport,
      otherGroups: f.useGroupStore.getState().groups,
      otherViewport: f.getLiveViewport(),
    };
  });
  expect(result.titles).toEqual(["A", "B"]);
  // Documented last-writer snapshot contract, not a collaboration merge promise.
  expect(result.groups).toHaveLength(1);
  expect(["A", "B"]).toContain(result.groups[0].title);
  expect([10, 20]).toContain(result.viewport.panX);
  expect(result.viewport.panY).toBe(result.viewport.panX);
  expect(result.otherGroups).toEqual([]);
  expect(result.otherViewport.panX).not.toBe(result.viewport.panX);
  await b.close();
});

test("guest tab refreshes once per overlapping burst, even after an abort", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "nook_guest_notes",
      JSON.stringify([
        {
          _id: "a",
          _creationTime: 1,
          userId: "guest",
          trashed: false,
          title: "Original",
          x: 100,
          y: 100,
          width: 240,
          height: 200,
          zIndex: 1,
          color: "yellow",
          boardId: "guest-board",
        },
      ]),
    );
    window.BroadcastChannel = class extends BroadcastChannel {
      constructor(name: string) {
        super(name);
        if (name === "nook-guest-state") window.guestReceiver ??= this;
      }
    };
  });
  await page.goto("/");
  await expect(page.getByText("Original", { exact: true })).toBeAttached();
  const counts = await page.evaluateHandle(() => {
    const counts = { opens: 0 };
    const open = indexedDB.open.bind(indexedDB);
    indexedDB.open = (name, version) => {
      if (name === "nook-guest-state") counts.opens++;
      return open(name, version);
    };
    const burst = () => {
      for (let i = 0; i < 30; i++) {
        window.guestReceiver.dispatchEvent(new MessageEvent("message", { data: "changed" }));
      }
    };
    const get = IDBObjectStore.prototype.get;
    let reads = 0;
    IDBObjectStore.prototype.get = function (key) {
      const request = get.call(this, key);
      if (key !== "notes") return request;
      const tx = this.transaction;
      if (++reads === 1) {
        burst();
        tx.abort();
      } else if (reads === 2) {
        // Notify during recovery. Only the next read can see this journal entry.
        burst();
        tx.addEventListener("complete", () => {
          const edit = {
            id: "a",
            updates: { title: "Latest" },
            issued: 1,
            writer: "other",
            seq: 1,
          };
          localStorage.setItem("nook_guest_edit_other_1", JSON.stringify(edit));
        });
      }
      return request;
    };
    const sender = new BroadcastChannel("nook-guest-state");
    sender.postMessage("changed");
    sender.close();
    return counts;
  });
  await expect(page.getByText("Latest", { exact: true })).toBeAttached();
  expect(await counts.jsonValue()).toEqual({ opens: 3 });
});
