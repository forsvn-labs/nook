import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { authComponent } from "./auth";
import { PLAN_LIMITS, type AuthUser } from "./membershipHelpers";
import { deleteOwnedStorage } from "./files";

async function requireBoardOwner(
  ctx: MutationCtx,
  boardId: Id<"boards">,
): Promise<{ user: AuthUser; board: Doc<"boards"> }> {
  const user = await authComponent.getAuthUser(ctx);
  const board = await ctx.db.get(boardId);
  if (!board || board.userId !== user._id) throw new Error("Not found");
  return { user, board };
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return [];
    return await ctx.db
      .query("boards")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();
  },
});

export const create = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const user = await authComponent.getAuthUser(ctx);
    const boards = await ctx.db
      .query("boards")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();
    if (boards.length >= PLAN_LIMITS.free.maxBoards) {
      throw new Error("BoardLimitReached");
    }
    const name = args.name.trim().slice(0, 100);
    if (!name) throw new Error("Board name is required");
    return await ctx.db.insert("boards", {
      userId: user._id,
      name,
    });
  },
});

export const update = mutation({
  args: { id: v.id("boards"), name: v.string() },
  handler: async (ctx, args) => {
    await requireBoardOwner(ctx, args.id);
    const name = args.name.trim().slice(0, 100);
    if (!name) throw new Error("Board name is required");
    await ctx.db.patch(args.id, { name });
  },
});

// Optimized: fetch all user's notes in one query, then count per board in JS.
export const listWithCounts = query({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return [];

    const boards = await ctx.db
      .query("boards")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    if (boards.length === 0) return [];

    const allNotes = await ctx.db
      .query("notes")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    const countByBoard = new Map<string, number>();
    for (const note of allNotes) {
      if (!note.trashed) {
        countByBoard.set(note.boardId, (countByBoard.get(note.boardId) ?? 0) + 1);
      }
    }

    return boards.map((board) => ({
      ...board,
      noteCount: countByBoard.get(board._id) ?? 0,
    }));
  },
});

export const remove = mutation({
  args: { id: v.id("boards") },
  handler: async (ctx, args) => {
    await requireBoardOwner(ctx, args.id);
    const notes = await ctx.db
      .query("notes")
      .withIndex("by_board_trashed", (q) => q.eq("boardId", args.id))
      .collect();
    const seen = new Set<string>();
    for (const note of notes) await ctx.db.delete(note._id);
    for (const note of notes) {
      if (note.storageId && !seen.has(note.storageId)) {
        seen.add(note.storageId);
        await deleteOwnedStorage(ctx, note.storageId);
      }
    }
    await ctx.db.delete(args.id);
  },
});
