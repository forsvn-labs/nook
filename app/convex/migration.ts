import { v } from "convex/values";
import { mutation } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { authComponent } from "./auth";
import { NOTE_BOUNDS, PLAN_LIMITS, clampFiniteSafe } from "./membershipHelpers";
import { cardPayloadFields } from "./schema";
import { assertOwnsStorage } from "./files";

export const importLocalData = mutation({
  args: {
    boards: v.array(
      v.object({
        localId: v.string(),
        name: v.string(),
        creationTime: v.number(),
      }),
    ),
    notes: v.array(
      v.object({
        localBoardId: v.string(),
        title: v.string(),
        description: v.optional(v.string()),
        color: v.string(),
        x: v.number(),
        y: v.number(),
        width: v.number(),
        height: v.number(),
        zIndex: v.number(),
        trashed: v.boolean(),
        trashedAt: v.optional(v.number()),
        ...cardPayloadFields,
      }),
    ),
  },
  handler: async (ctx, args) => {
    const user = await authComponent.getAuthUser(ctx);

    const existing = await ctx.db
      .query("boards")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();
    if (existing) return { imported: false, reason: "User already has data" };

    const { maxBoards, maxNotesPerBoard } = PLAN_LIMITS.free;

    if (args.boards.length > maxBoards) throw new Error("BoardLimitReached");
    const boardKeys = new Set<string>();
    for (const board of args.boards) {
      if (!board.name.trim() || boardKeys.has(board.localId)) throw new Error("Invalid migration board");
      boardKeys.add(board.localId);
    }
    const counts = new Map<string, number>();
    for (const note of args.notes) {
      if (!boardKeys.has(note.localBoardId)) throw new Error("Invalid migration board");
      const count = (counts.get(note.localBoardId) ?? 0) + 1;
      if (count > maxNotesPerBoard) throw new Error("NoteLimitReached");
      counts.set(note.localBoardId, count);
    }

    const idMap: Record<string, Id<"boards">> = {};
    const boardsToImport = args.boards.slice(0, maxBoards);

    for (const board of boardsToImport) {
      const name = board.name.trim().slice(0, 100);
      if (!name) continue;
      const newId = await ctx.db.insert("boards", {
        userId: user._id,
        name,
      });
      idMap[board.localId] = newId;
    }

    const noteCounts: Record<string, number> = {};
    for (const note of args.notes) {
      const newBoardId = idMap[note.localBoardId];
      if (!newBoardId) continue;

      const count = noteCounts[newBoardId] ?? 0;
      if (count >= maxNotesPerBoard) continue;
      noteCounts[newBoardId] = count + 1;

      if (note.storageId) {
        await assertOwnsStorage(ctx, user._id, note.storageId);
      }

      await ctx.db.insert("notes", {
        userId: user._id,
        boardId: newBoardId,
        title: note.title.slice(0, 200),
        description: note.description?.slice(0, 100_000),
        color: note.color.slice(0, 50),
        x: clampFiniteSafe(note.x, NOTE_BOUNDS.x.min, NOTE_BOUNDS.x.max),
        y: clampFiniteSafe(note.y, NOTE_BOUNDS.y.min, NOTE_BOUNDS.y.max),
        width: clampFiniteSafe(note.width, NOTE_BOUNDS.width.min, NOTE_BOUNDS.width.max),
        height: clampFiniteSafe(note.height, NOTE_BOUNDS.height.min, NOTE_BOUNDS.height.max),
        zIndex: clampFiniteSafe(note.zIndex, NOTE_BOUNDS.zIndex.min, NOTE_BOUNDS.zIndex.max),
        trashed: note.trashed,
        trashedAt: note.trashedAt,
        kind: note.kind,
        mime: note.mime?.slice(0, 200),
        fileName: note.fileName?.slice(0, 240),
        fileSize: note.fileSize,
        storageId: note.storageId,
        href: note.href?.slice(0, 2000),
        htmlAlt: note.htmlAlt?.slice(0, 100_000),
        unfurlTitle: note.unfurlTitle?.slice(0, 300),
        unfurlDescription: note.unfurlDescription?.slice(0, 1000),
        unfurlImage: note.unfurlImage?.slice(0, 2000),
        unfurlFavicon: note.unfurlFavicon?.slice(0, 2000),
        aspectRatio: note.aspectRatio,
        textPreview: note.textPreview?.slice(0, 20_000),
      });
    }

    return { imported: true, boards: boardsToImport.length, notes: args.notes.length };
  },
});
