import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { authComponent } from "./auth";
import { NOTE_BOUNDS, PLAN_LIMITS, clampFiniteStrict, type AuthUser } from "./membershipHelpers";
import { cardPayloadFields } from "./schema";
import { descriptionExceedsLimit, dropsTablesWithoutSupport } from "../shared/note-limits";
import { assertOwnsStorage, deleteOwnedStorage } from "./files";

const MAX_BULK_SIZE = 100;

const VALID_NOTE_COLORS = new Set([
  "default",
  "yellow",
  "pink",
  "blue",
  "green",
  "lavender",
  "peach",
  "mint",
]);

interface NoteFieldsInput {
  title?: string;
  description?: string;
  color?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  kind?: "note" | "link" | "image" | "video" | "audio" | "document" | "data";
  mime?: string;
  fileName?: string;
  fileSize?: number;
  storageId?: Id<"_storage">;
  href?: string;
  htmlAlt?: string;
  unfurlTitle?: string;
  unfurlDescription?: string;
  unfurlImage?: string;
  unfurlFavicon?: string;
  aspectRatio?: number;
  textPreview?: string;
}

function sanitizeNoteFields(fields: NoteFieldsInput): NoteFieldsInput {
  const out: NoteFieldsInput = {};
  if (fields.title !== undefined) out.title = fields.title.slice(0, 200);
  if (fields.description !== undefined) {
    // Refuse instead of silently dropping the tail of a long note.
    if (descriptionExceedsLimit(fields.description)) throw new Error("NoteTooLong");
    out.description = fields.description;
  }
  if (fields.color !== undefined)
    out.color = VALID_NOTE_COLORS.has(fields.color) ? fields.color : "default";
  if (fields.x !== undefined)
    out.x = clampFiniteStrict(fields.x, NOTE_BOUNDS.x.min, NOTE_BOUNDS.x.max);
  if (fields.y !== undefined)
    out.y = clampFiniteStrict(fields.y, NOTE_BOUNDS.y.min, NOTE_BOUNDS.y.max);
  if (fields.width !== undefined)
    out.width = clampFiniteStrict(fields.width, NOTE_BOUNDS.width.min, NOTE_BOUNDS.width.max);
  if (fields.height !== undefined)
    out.height = clampFiniteStrict(fields.height, NOTE_BOUNDS.height.min, NOTE_BOUNDS.height.max);
  if (fields.zIndex !== undefined)
    out.zIndex = clampFiniteStrict(fields.zIndex, NOTE_BOUNDS.zIndex.min, NOTE_BOUNDS.zIndex.max);
  if (fields.kind !== undefined) out.kind = fields.kind;
  if (fields.mime !== undefined) out.mime = fields.mime.slice(0, 200);
  if (fields.fileName !== undefined) out.fileName = fields.fileName.slice(0, 240);
  if (fields.fileSize !== undefined)
    out.fileSize = clampFiniteStrict(fields.fileSize, 0, 50_000_000);
  if (fields.storageId !== undefined) out.storageId = fields.storageId;
  if (fields.href !== undefined) out.href = fields.href.slice(0, 2000);
  if (fields.htmlAlt !== undefined) out.htmlAlt = fields.htmlAlt.slice(0, 100_000);
  if (fields.unfurlTitle !== undefined) out.unfurlTitle = fields.unfurlTitle.slice(0, 300);
  if (fields.unfurlDescription !== undefined)
    out.unfurlDescription = fields.unfurlDescription.slice(0, 1000);
  if (fields.unfurlImage !== undefined) out.unfurlImage = fields.unfurlImage.slice(0, 2000);
  if (fields.unfurlFavicon !== undefined) out.unfurlFavicon = fields.unfurlFavicon.slice(0, 2000);
  if (fields.aspectRatio !== undefined)
    out.aspectRatio = clampFiniteStrict(fields.aspectRatio, 0.1, 10);
  if (fields.textPreview !== undefined) out.textPreview = fields.textPreview.slice(0, 20_000);
  return out;
}

async function requireNoteOwner(
  ctx: MutationCtx,
  noteId: Id<"notes">,
): Promise<{ user: AuthUser; note: Doc<"notes"> }> {
  const user = await authComponent.getAuthUser(ctx);
  const note = await ctx.db.get(noteId);
  if (!note || note.userId !== user._id) throw new Error("Not found");
  return { user, note };
}

async function countActiveNotes(ctx: MutationCtx, boardId: Id<"boards">): Promise<number> {
  const activeNotes = await ctx.db
    .query("notes")
    .withIndex("by_board_trashed", (q) => q.eq("boardId", boardId).eq("trashed", false))
    .collect();
  return activeNotes.length;
}

async function checkNoteLimitOrThrow(ctx: MutationCtx, boardId: Id<"boards">): Promise<void> {
  const activeCount = await countActiveNotes(ctx, boardId);
  if (activeCount >= PLAN_LIMITS.free.maxNotesPerBoard) {
    throw new Error("NoteLimitReached");
  }
}

export const listByBoard = query({
  args: { boardId: v.id("boards") },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return [];
    const board = await ctx.db.get(args.boardId);
    if (!board || board.userId !== user._id) return [];
    return await ctx.db
      .query("notes")
      .withIndex("by_board_trashed", (q) => q.eq("boardId", args.boardId))
      .collect();
  },
});

export const create = mutation({
  args: {
    boardId: v.id("boards"),
    title: v.string(),
    description: v.optional(v.string()),
    color: v.string(),
    x: v.number(),
    y: v.number(),
    width: v.number(),
    height: v.number(),
    zIndex: v.number(),
    ...cardPayloadFields,
  },
  handler: async (ctx, args) => {
    const user = await authComponent.getAuthUser(ctx);
    const board = await ctx.db.get(args.boardId);
    if (!board || board.userId !== user._id) throw new Error("Not found");
    await checkNoteLimitOrThrow(ctx, args.boardId);
    const sanitized = sanitizeNoteFields(args);
    if (sanitized.storageId) {
      await assertOwnsStorage(ctx, user._id, sanitized.storageId);
    }
    return await ctx.db.insert("notes", {
      userId: user._id,
      boardId: args.boardId,
      title: sanitized.title!,
      color: sanitized.color!,
      x: sanitized.x!,
      y: sanitized.y!,
      width: sanitized.width!,
      height: sanitized.height!,
      zIndex: sanitized.zIndex!,
      description: sanitized.description,
      trashed: false,
      kind: sanitized.kind,
      mime: sanitized.mime,
      fileName: sanitized.fileName,
      fileSize: sanitized.fileSize,
      storageId: sanitized.storageId,
      href: sanitized.href,
      htmlAlt: sanitized.htmlAlt,
      unfurlTitle: sanitized.unfurlTitle,
      unfurlDescription: sanitized.unfurlDescription,
      unfurlImage: sanitized.unfurlImage,
      unfurlFavicon: sanitized.unfurlFavicon,
      aspectRatio: sanitized.aspectRatio,
      textPreview: sanitized.textPreview,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("notes"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    color: v.optional(v.string()),
    x: v.optional(v.number()),
    y: v.optional(v.number()),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    zIndex: v.optional(v.number()),
    // New editors that can round-trip tables send true. Older clients omit it.
    editorSupportsTables: v.optional(v.boolean()),
    ...cardPayloadFields,
  },
  handler: async (ctx, args) => {
    const { user, note } = await requireNoteOwner(ctx, args.id);
    const { id, editorSupportsTables, ...updates } = args;
    const sanitized = sanitizeNoteFields(updates);
    if (
      dropsTablesWithoutSupport(
        note.description,
        sanitized.description,
        editorSupportsTables === true,
      )
    ) {
      throw new Error("TablesNotSupportedByEditor");
    }
    if (sanitized.storageId) {
      await assertOwnsStorage(ctx, user._id, sanitized.storageId);
    }
    await ctx.db.patch(id, sanitized);
    if (sanitized.storageId && note.storageId && note.storageId !== sanitized.storageId) {
      await deleteOwnedStorage(ctx, note.storageId);
    }
  },
});

export const bringToFront = mutation({
  args: { id: v.id("notes") },
  handler: async (ctx, args) => {
    const { note } = await requireNoteOwner(ctx, args.id);
    const activeNotes = await ctx.db
      .query("notes")
      .withIndex("by_board_trashed", (q) => q.eq("boardId", note.boardId).eq("trashed", false))
      .collect();
    let maxZ = 0;
    for (const n of activeNotes) {
      if (n.zIndex > maxZ) maxZ = n.zIndex;
    }
    if (note.zIndex >= maxZ) return;
    const newZ = clampFiniteStrict(maxZ + 1, NOTE_BOUNDS.zIndex.min, NOTE_BOUNDS.zIndex.max);
    await ctx.db.patch(args.id, { zIndex: newZ });
  },
});

export const trash = mutation({
  args: { id: v.id("notes") },
  handler: async (ctx, args) => {
    await requireNoteOwner(ctx, args.id);
    await ctx.db.patch(args.id, { trashed: true, trashedAt: Date.now() });
  },
});

export const restore = mutation({
  args: { id: v.id("notes") },
  handler: async (ctx, args) => {
    const { note } = await requireNoteOwner(ctx, args.id);
    await checkNoteLimitOrThrow(ctx, note.boardId);
    await ctx.db.patch(args.id, { trashed: false, trashedAt: undefined });
  },
});

export const bulkTrash = mutation({
  args: { ids: v.array(v.id("notes")) },
  handler: async (ctx, args) => {
    if (args.ids.length > MAX_BULK_SIZE) {
      throw new Error(`Cannot bulk trash more than ${MAX_BULK_SIZE} notes at once`);
    }
    const user = await authComponent.getAuthUser(ctx);
    const now = Date.now();
    await Promise.all(
      args.ids.map(async (id) => {
        const note = await ctx.db.get(id);
        if (note && note.userId === user._id) {
          await ctx.db.patch(id, { trashed: true, trashedAt: now });
        }
      }),
    );
  },
});

export const bulkUpdatePositions = mutation({
  args: {
    updates: v.array(
      v.object({
        id: v.id("notes"),
        x: v.number(),
        y: v.number(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    if (args.updates.length > MAX_BULK_SIZE) {
      throw new Error(`Cannot bulk update more than ${MAX_BULK_SIZE} notes at once`);
    }
    const user = await authComponent.getAuthUser(ctx);
    await Promise.all(
      args.updates.map(async ({ id, x, y }) => {
        const note = await ctx.db.get(id);
        if (note && note.userId === user._id) {
          await ctx.db.patch(id, sanitizeNoteFields({ x, y }));
        }
      }),
    );
  },
});

async function bulkUpdateField(ctx: MutationCtx, ids: Id<"notes">[], fields: NoteFieldsInput) {
  if (ids.length > MAX_BULK_SIZE) {
    throw new Error(`Cannot bulk update more than ${MAX_BULK_SIZE} notes at once`);
  }
  const user = await authComponent.getAuthUser(ctx);
  const sanitized = sanitizeNoteFields(fields);
  await Promise.all(
    ids.map(async (id) => {
      const note = await ctx.db.get(id);
      if (note && note.userId === user._id) {
        await ctx.db.patch(id, sanitized);
      }
    }),
  );
}

export const bulkUpdateColor = mutation({
  args: {
    ids: v.array(v.id("notes")),
    color: v.string(),
  },
  handler: (ctx, args) => bulkUpdateField(ctx, args.ids, { color: args.color }),
});
