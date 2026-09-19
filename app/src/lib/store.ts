import { create } from 'zustand';
import { useCanvasStore } from './canvas-store';
import { useGroupStore } from './group-store';

export const LAST_BOARD_KEY = 'nook_lastBoardId';

interface UIState {
  // Board selection
  currentBoardId: string | null;

  // Selection
  selectedNoteIds: Set<string>;

  // UI state
  editingNoteId: string | null;

  // UI Actions
  setCurrentBoard: (boardId: string | null) => void;
  setEditingNoteId: (noteId: string | null) => void;

  // Selection actions
  toggleNoteSelection: (noteId: string) => void;
  clearSelection: () => void;
  selectAllNotes: (noteIds: string[]) => void;
  setSelectedNoteIds: (ids: Set<string>) => void;

}

export const useUIStore = create<UIState>((set, get) => ({
  currentBoardId: null,
  selectedNoteIds: new Set<string>(),
  editingNoteId: null,

  setEditingNoteId: (noteId: string | null) => set({ editingNoteId: noteId }),
  setCurrentBoard: (boardId: string | null) => {
    useCanvasStore.getState().loadForBoard(boardId);
    useGroupStore.getState().loadForBoard(boardId);
    set({
      currentBoardId: boardId,
      selectedNoteIds: new Set<string>(),
      editingNoteId: null,
    });
    try {
      if (boardId) {
        localStorage.setItem(LAST_BOARD_KEY, boardId);
      } else {
        localStorage.removeItem(LAST_BOARD_KEY);
      }
    } catch (e) {
      console.warn('Failed to persist last board ID:', e);
    }
  },

  toggleNoteSelection: (noteId: string) => {
    set(state => {
      const newSelection = new Set(state.selectedNoteIds);
      if (newSelection.has(noteId)) {
        newSelection.delete(noteId);
      } else {
        newSelection.add(noteId);
      }
      return { selectedNoteIds: newSelection };
    });
  },

  clearSelection: () => {
    if (get().selectedNoteIds.size === 0) return;
    set({ selectedNoteIds: new Set<string>() });
  },

  selectAllNotes: (noteIds: string[]) => {
    set({ selectedNoteIds: new Set(noteIds) });
  },

  setSelectedNoteIds: (ids) => set({ selectedNoteIds: ids }),
}));
