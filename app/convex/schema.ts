import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const cardKindValidator = v.union(
  v.literal("note"),
  v.literal("link"),
  v.literal("image"),
  v.literal("video"),
  v.literal("audio"),
  v.literal("document"),
  v.literal("data"),
);

export const cardPayloadFields = {
  kind: v.optional(cardKindValidator),
  mime: v.optional(v.string()),
  fileName: v.optional(v.string()),
  fileSize: v.optional(v.number()),
  storageId: v.optional(v.id("_storage")),
  href: v.optional(v.string()),
  htmlAlt: v.optional(v.string()),
  unfurlTitle: v.optional(v.string()),
  unfurlDescription: v.optional(v.string()),
  unfurlImage: v.optional(v.string()),
  unfurlFavicon: v.optional(v.string()),
  aspectRatio: v.optional(v.number()),
  textPreview: v.optional(v.string()),
};

export default defineSchema(
  {
    userMemberships: defineTable({
      userId: v.string(),
      email: v.string(),
    }).index("by_email", ["email"]),

    boards: defineTable({
      userId: v.string(),
      name: v.string(),
    }).index("by_user", ["userId"]),

    notes: defineTable({
      userId: v.string(),
      boardId: v.id("boards"),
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
    })
      .index("by_user", ["userId"])
      .index("by_board_trashed", ["boardId", "trashed"]),

    ownedFiles: defineTable({
      userId: v.string(),
      storageId: v.id("_storage"),
    })
      .index("by_storageId", ["storageId"])
      .index("by_user", ["userId"]),
  },
  { schemaValidation: true },
);
