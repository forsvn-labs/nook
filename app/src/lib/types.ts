import type { Doc, Id } from "../../convex/_generated/dataModel";

export type Board = Doc<"boards">;
export type Note = Doc<"notes">;

export type BoardId = Id<"boards">;
export type NoteId = Id<"notes">;
