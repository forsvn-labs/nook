import { create } from 'zustand';
import { DEFAULT_CANVAS } from './constants';
import { safeLocalStorageGet, safeLocalStorageSet } from './utils';
import { clampZoom } from './canvas-viewport';

export interface CanvasViewport {
  panX: number;
  panY: number;
  zoom: number;
}

interface CanvasState extends CanvasViewport {
  setCanvas: (partial: Partial<CanvasViewport>) => void;
  setCanvasLive: (partial: Partial<CanvasViewport>) => void;
  commitCanvas: () => void;
  loadForBoard: (boardId: string | null) => void;
}

let live: CanvasViewport = { ...DEFAULT_CANVAS };
const liveListeners = new Set<(viewport: CanvasViewport) => void>();
let saveCanvasTimer: ReturnType<typeof setTimeout> | null = null;
let commitReactTimer: ReturnType<typeof setTimeout> | null = null;
let currentBoardIdForSave: string | null = null;

export function getLiveViewport(): CanvasViewport {
  return live;
}

export function subscribeLiveViewport(listener: (viewport: CanvasViewport) => void): () => void {
  liveListeners.add(listener);
  return () => {
    liveListeners.delete(listener);
  };
}

export function worldTransform(viewport: CanvasViewport): string {
  return `scale(${viewport.zoom}) translate3d(${viewport.panX}px, ${viewport.panY}px, 0)`;
}

function emitLive() {
  for (const listener of liveListeners) listener(live);
}

function mergeViewport(current: CanvasViewport, partial: Partial<CanvasViewport>): CanvasViewport {
  return {
    panX: partial.panX !== undefined && Number.isFinite(partial.panX) ? partial.panX : current.panX,
    panY: partial.panY !== undefined && Number.isFinite(partial.panY) ? partial.panY : current.panY,
    zoom: partial.zoom !== undefined && Number.isFinite(partial.zoom) ? clampZoom(partial.zoom) : current.zoom,
  };
}

function writeLive(partial: Partial<CanvasViewport>): CanvasViewport {
  const next = mergeViewport(live, partial);
  if (next.panX === live.panX && next.panY === live.panY && next.zoom === live.zoom) return live;
  live = next;
  emitLive();
  return live;
}

function scheduleSave(boardId: string, canvas: CanvasViewport) {
  if (saveCanvasTimer) clearTimeout(saveCanvasTimer);
  currentBoardIdForSave = boardId;
  saveCanvasTimer = setTimeout(() => {
    if (currentBoardIdForSave === boardId) {
      safeLocalStorageSet(`nook_canvas_${boardId}`, JSON.stringify(canvas));
    }
  }, 300);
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

export const useCanvasStore = create<CanvasState>((set) => ({
  panX: DEFAULT_CANVAS.panX,
  panY: DEFAULT_CANVAS.panY,
  zoom: DEFAULT_CANVAS.zoom,

  setCanvas: (partial) => {
    const next = writeLive(partial);
    set(next);
    if (currentBoardIdForSave) scheduleSave(currentBoardIdForSave, next);
  },

  setCanvasLive: (partial) => {
    const next = writeLive(partial);
    if (currentBoardIdForSave) scheduleSave(currentBoardIdForSave, next);
    if (commitReactTimer) clearTimeout(commitReactTimer);
    commitReactTimer = setTimeout(() => {
      commitReactTimer = null;
      useCanvasStore.setState(live);
    }, 120);
  },

  commitCanvas: () => {
    if (commitReactTimer) {
      clearTimeout(commitReactTimer);
      commitReactTimer = null;
    }
    useCanvasStore.setState(live);
    if (currentBoardIdForSave) scheduleSave(currentBoardIdForSave, live);
  },

  loadForBoard: (boardId) => {
    if (saveCanvasTimer) clearTimeout(saveCanvasTimer);
    if (commitReactTimer) clearTimeout(commitReactTimer);
    commitReactTimer = null;
    if (boardId) {
      currentBoardIdForSave = boardId;
      const canvas = loadCanvasState(boardId);
      live = canvas;
      emitLive();
      set(canvas);
    } else {
      currentBoardIdForSave = null;
      live = { ...DEFAULT_CANVAS };
      emitLive();
      set({ ...DEFAULT_CANVAS });
    }
  },
}));
