import { useMemo, type ReactNode } from "react";
import { useNotes, useNoteMutations } from "./convex-hooks";
import type { Id } from "../../convex/_generated/dataModel";
import {
  NoteProvider,
  type NoteActions,
  type NoteContextValue,
  type NoteData,
} from "./note-context";

const nid = (id: string) => {
  // SAFETY: canvas ids for signed-in boards are Convex note document ids.
  return id as Id<"notes">;
};
const bid = (id: string) => {
  // SAFETY: the current board id is a Convex boards document id.
  return id as Id<"boards">;
};

interface AuthNoteProviderProps {
  boardId: string;
  children: ReactNode;
}

export function AuthNoteProvider({ boardId, children }: AuthNoteProviderProps) {
  const allNotes = useNotes(bid(boardId));
  const mutations = useNoteMutations();

  const actions: NoteActions = useMemo(() => {
    const updateNote: NoteActions["updateNote"] = (id, updates) => {
      const args = {
        ...updates,
        // SAFETY: storage ids are minted by Convex _storage after upload.
        storageId: updates.storageId as Id<"_storage"> | undefined,
      };
      // This editor round-trips tables, so it may rewrite a table note body.
      if (updates.description !== undefined) {
        return mutations.updateNote(nid(id), { ...args, editorSupportsTables: true });
      }
      return mutations.updateNote(nid(id), args);
    };
    return {
      createNote: (args) =>
        mutations.createNote({
          ...args,
          boardId: bid(args.boardId),
          // SAFETY: storage ids are minted by Convex _storage after upload.
          storageId: args.storageId as Id<"_storage"> | undefined,
        }),
      updateNote,
      bulkUpdateNotes: async (patches) => {
        await Promise.all(patches.map(({ id, updates }) => updateNote(id, updates)));
      },
      bulkRestore: async (ids) => {
        await Promise.all(ids.map((id) => mutations.restoreNote(nid(id))));
      },
      updateNotePosition: (id, x, y) => mutations.updateNotePosition(nid(id), x, y),
      bringToFront: (id) => mutations.bringToFront(nid(id)),
      trashNote: (id) => mutations.trashNote(nid(id)),
      restoreNote: (id) => mutations.restoreNote(nid(id)),
      bulkTrash: (ids) => mutations.bulkTrash(ids.map(nid)),
      bulkUpdatePositions: (updates) =>
        mutations.bulkUpdatePositions(updates.map((u) => ({ ...u, id: nid(u.id) }))),
      bulkUpdateColor: (ids, color) => mutations.bulkUpdateColor(ids.map(nid), color),
    };
  }, [mutations]);

  const value: NoteContextValue = useMemo(
    () => ({
      // SAFETY: Convex note documents share the canvas NoteData field set.
      notes: allNotes as NoteData[] | undefined,
      actions,
    }),
    [allNotes, actions],
  );

  return <NoteProvider value={value}>{children}</NoteProvider>;
}
