import { CARD_FIELD_KEYS } from "./card-fields";
import { GUEST_BOARD_ID } from "./guest-store";
import { noteKind, type CreateNoteArgs, type NoteData } from "./note-context";

/** Arguments that create the same card again, moved by `offset` in both directions. */
export function copyArgs(card: NoteData, offset: number, zIndex: number): CreateNoteArgs {
  const args: CreateNoteArgs = {
    boardId: card.boardId,
    title: card.title,
    description: card.description,
    color: card.color,
    x: card.x + offset,
    y: card.y + offset,
    width: card.width,
    height: card.height,
    zIndex,
  };
  for (const key of CARD_FIELD_KEYS) {
    if (card[key] !== undefined) Object.assign(args, { [key]: card[key] });
  }
  return args;
}

/** Only guest text notes can be copied together without staging any files. */
export function guestNoteCopies(
  ordered: NoteData[],
  offset: number,
  topZ: number,
): NoteData[] | null {
  if (
    ordered.length < 2 ||
    ordered.some((card) => card.boardId !== GUEST_BOARD_ID || noteKind(card) !== "note")
  )
    return null;

  return ordered.map((card, index) => ({
    ...copyArgs(card, offset, topZ + index + 1),
    _id: crypto.randomUUID(),
    _creationTime: Date.now(),
    userId: "guest",
    trashed: false,
  }));
}
