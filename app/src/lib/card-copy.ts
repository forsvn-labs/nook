import { CARD_FIELD_KEYS } from "./card-fields";
import type { CreateNoteArgs, NoteData } from "./note-context";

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
