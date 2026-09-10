import { create } from 'zustand';
import { DEFAULT_CANVAS } from './constants';
import { safeLocalStorageGet, safeLocalStorageSet } from './utils';
import { clampZoom } from './canvas-viewport';

interface CanvasViewport {
  panX: number;
  panY: number;
  zoom: number;
}

interface CanvasState extends CanvasViewport {
  setCanvas: (partial: Partial<CanvasViewport>) => void;
  loadForBoard: (boardId: string | null) => void;
}

function loadCanvasState(boardId: string): CanvasViewport {
  const stored = safeLocalStorageGet<CanvasViewport | null>(`nook_canvas_${boardId}`, null);
  if (!stored || Array.isArray(stored)) return { ...DEFAULT_CANVAS };
  return {
    panX: Number.isFinite(stored.panX) ? stored.panX : DEFAULT_CANVAS.panX,
    panY: Number.isFinite(stored.panY) ? stored.panY : DEFAULT_CANVAS.panY,
    zoom: Number.isFinite(stored.zoom) ? clampZoom(stored.zoom) : DEFAULT_CANVAS.zoom,
  };
}

let saveCanvasTimer: ReturnType<typeof setTimeout> | null = null;
let currentBoardIdForSave: string | null = null;

function saveCanvasState(boardId: string, canvas: CanvasViewport) {
  if (saveCanvasTimer) clearTimeout(saveCanvasTimer);
  currentBoardIdForSave = boardId;
  saveCanvasTimer = setTimeout(() => {
    if (currentBoardIdForSave === boardId) {
      safeLocalStorageSet(`nook_canvas_${boardId}`, JSON.stringify(canvas));
    }
  }, 300);
}

export const useCanvasStore = create<CanvasState>((set, get) => ({
  panX: DEFAULT_CANVAS.panX,
  panY: DEFAULT_CANVAS.panY,
  zoom: DEFAULT_CANVAS.zoom,

  setCanvas: (partial) => {
    set(state => ({
      panX: partial.panX !== undefined && Number.isFinite(partial.panX) ? partial.panX : state.panX,
      panY: partial.panY !== undefined && Number.isFinite(partial.panY) ? partial.panY : state.panY,
      zoom: partial.zoom !== undefined && Number.isFinite(partial.zoom) ? clampZoom(partial.zoom) : state.zoom,
    }));
    if (currentBoardIdForSave) {
      const { panX, panY, zoom } = get();
      saveCanvasState(currentBoardIdForSave, { panX, panY, zoom });
    }
  },

  loadForBoard: (boardId) => {
    if (saveCanvasTimer) clearTimeout(saveCanvasTimer);
    if (boardId) {
      currentBoardIdForSave = boardId;
      const canvas = loadCanvasState(boardId);
      set(canvas);
    } else {
      currentBoardIdForSave = null;
      set({ ...DEFAULT_CANVAS });
    }
  },
}));
