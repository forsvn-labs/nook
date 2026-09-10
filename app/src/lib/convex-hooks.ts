import { useQuery, useMutation } from "convex/react";
import type { FunctionArgs } from "convex/server";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useMemo } from "react";
import { trackSync } from "./sync-store";


export function useBoardMutations() {
  const createBoard = useMutation(api.boards.create);
  const updateBoard = useMutation(api.boards.update);
  const removeBoard = useMutation(api.boards.remove);

  return useMemo(() => ({
    createBoard: (name: string) => trackSync(() => createBoard({ name })),
    updateBoard: (id: Id<"boards">, name: string) => trackSync(() => updateBoard({ id, name })),
    removeBoard: (id: Id<"boards">) => trackSync(() => removeBoard({ id })),
  }), [createBoard, updateBoard, removeBoard]);
}

export function useBoardsWithCounts() {
  return useQuery(api.boards.listWithCounts);
}


export function useNotes(boardId: Id<"boards"> | null) {
  return useQuery(
    api.notes.listByBoard,
    boardId ? { boardId } : "skip",
  );
}

export function useNoteMutations() {
  const createNote = useMutation(api.notes.create);
  const updateNote = useMutation(api.notes.update);
  const bringToFront = useMutation(api.notes.bringToFront);
  const trashNote = useMutation(api.notes.trash);
  const restoreNote = useMutation(api.notes.restore);
  const bulkTrash = useMutation(api.notes.bulkTrash);
  const bulkUpdatePositions = useMutation(api.notes.bulkUpdatePositions);
  const bulkUpdateColor = useMutation(api.notes.bulkUpdateColor);
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);

  return useMemo(() => ({
    createNote: (args: FunctionArgs<typeof api.notes.create>) =>
      trackSync(() => createNote(args)),
    updateNote: (
      id: Id<"notes">,
      updates: Omit<FunctionArgs<typeof api.notes.update>, "id">,
    ) => trackSync(() => updateNote({ id, ...updates })),
    updateNotePosition: (id: Id<"notes">, x: number, y: number) =>
      updateNote({ id, x, y }),
    bringToFront: (id: Id<"notes">) => trackSync(() => bringToFront({ id })),
    trashNote: (id: Id<"notes">) => trackSync(() => trashNote({ id })),
    restoreNote: (id: Id<"notes">) => trackSync(() => restoreNote({ id })),
    bulkTrash: (ids: Id<"notes">[]) => trackSync(() => bulkTrash({ ids })),
    bulkUpdatePositions: (updates: { id: Id<"notes">; x: number; y: number }[]) =>
      bulkUpdatePositions({ updates }),
    bulkUpdateColor: (ids: Id<"notes">[], color: string) =>
      trackSync(() => bulkUpdateColor({ ids, color })),
    generateUploadUrl: () => trackSync(() => generateUploadUrl()),
  }), [createNote, updateNote, bringToFront, trashNote, restoreNote, bulkTrash, bulkUpdatePositions, bulkUpdateColor, generateUploadUrl]);
}


export function useMigration() {
  const importData = useMutation(api.migration.importLocalData);

  return useMemo(() => ({
    importLocalData: (
      args: FunctionArgs<typeof api.migration.importLocalData>,
    ) => trackSync(() => importData(args)),
  }), [importData]);
}
