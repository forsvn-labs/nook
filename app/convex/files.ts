import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { authComponent } from "./auth";

export async function assertOwnsStorage(
  ctx: QueryCtx | MutationCtx,
  userId: string,
  storageId: Id<"_storage">,
): Promise<void> {
  const owned = await ctx.db
    .query("ownedFiles")
    .withIndex("by_storageId", (q) => q.eq("storageId", storageId))
    .unique();
  if (!owned || owned.userId !== userId) throw new Error("Not found");
}

export async function writeOwnership(
  ctx: MutationCtx,
  userId: string,
  storageId: Id<"_storage">,
): Promise<void> {
  if (!await ctx.db.system.get(storageId)) throw new Error("Not found");
  const existing = await ctx.db
    .query("ownedFiles")
    .withIndex("by_storageId", (q) => q.eq("storageId", storageId))
    .unique();
  if (existing) {
    if (existing.userId !== userId) throw new Error("Not found");
    return;
  }
  await ctx.db.insert("ownedFiles", { userId, storageId });
}

export async function deleteOwnedStorage(
  ctx: MutationCtx,
  storageId: Id<"_storage">,
): Promise<void> {
  const referenced = await ctx.db.query("notes").filter(q => q.eq(q.field("storageId"), storageId)).first();
  if (referenced) return;
  const existing = await ctx.db
    .query("ownedFiles")
    .withIndex("by_storageId", (q) => q.eq("storageId", storageId))
    .unique();
  if (existing) await ctx.db.delete(existing._id);
  await ctx.storage.delete(storageId);
}

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await authComponent.getAuthUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const claim = mutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    const user = await authComponent.getAuthUser(ctx);
    await writeOwnership(ctx, user._id, args.storageId);
  },
});

export const recordOwnership = internalMutation({
  args: {
    userId: v.string(),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    await writeOwnership(ctx, args.userId, args.storageId);
  },
});

export const getUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return null;
    const owned = await ctx.db
      .query("ownedFiles")
      .withIndex("by_storageId", (q) => q.eq("storageId", args.storageId))
      .unique();
    if (!owned || owned.userId !== user._id) return null;
    return await ctx.storage.getUrl(args.storageId);
  },
});
