import { create } from "zustand";
import { safeLocalStorageGet, safeLocalStorageSet } from "./utils";

export interface CanvasGroup {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  noteIds: string[];
}

export const DEFAULT_SPACE_WIDTH = 520;
export const DEFAULT_SPACE_HEIGHT = 360;
export const SPACE_PADDING = 36;

const GROUPS_KEY_PREFIX = "nook_groups_";

function storageKey(boardId: string): string {
  return `${GROUPS_KEY_PREFIX}${boardId}`;
}

function isCanvasGroup(value: unknown): value is CanvasGroup {
  if (value === null || Object.prototype.toString.call(value) !== "[object Object]") return false;
  // SAFETY: localStorage JSON groups are plain objects; each field is checked below.
  const raw = value as {
    id: unknown;
    title: unknown;
    x: unknown;
    y: unknown;
    width: unknown;
    height: unknown;
    noteIds: unknown;
  };
  if (Object.prototype.toString.call(raw.id) !== "[object String]") return false;
  if (Object.prototype.toString.call(raw.title) !== "[object String]") return false;
  if (Object.prototype.toString.call(raw.x) !== "[object Number]" || !Number.isFinite(Number(raw.x))) return false;
  if (Object.prototype.toString.call(raw.y) !== "[object Number]" || !Number.isFinite(Number(raw.y))) return false;
  if (Object.prototype.toString.call(raw.width) !== "[object Number]" || !Number.isFinite(Number(raw.width))) return false;
  if (Object.prototype.toString.call(raw.height) !== "[object Number]" || !Number.isFinite(Number(raw.height))) return false;
  if (!Array.isArray(raw.noteIds)) return false;
  for (const item of raw.noteIds) {
    if (Object.prototype.toString.call(item) !== "[object String]") return false;
  }
  return true;
}

export function readGroups(boardId: string): CanvasGroup[] {
  const raw = safeLocalStorageGet<unknown>(storageKey(boardId), []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isCanvasGroup);
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function persist(boardId: string, groups: CanvasGroup[]) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    safeLocalStorageSet(storageKey(boardId), JSON.stringify(groups));
  }, 160);
}

interface GroupStoreState {
  boardId: string | null;
  groups: CanvasGroup[];
  loadForBoard: (boardId: string | null) => void;
  replaceGroups: (groups: CanvasGroup[]) => void;
  createGroup: (input: Omit<CanvasGroup, "id"> & { id?: string }) => string;
  updateGroup: (id: string, patch: Partial<Omit<CanvasGroup, "id">>) => void;
  deleteGroup: (id: string) => void;
  setNoteMembership: (noteIds: string[], groupId: string | null) => void;
  forgetNotes: (noteIds: string[]) => void;
}

function mutate(set: (fn: (state: GroupStoreState) => Partial<GroupStoreState>) => void, fn: (groups: CanvasGroup[]) => CanvasGroup[]) {
  set((state) => {
    if (!state.boardId) return {};
    const groups = fn(state.groups);
    persist(state.boardId, groups);
    return { groups };
  });
}

export const useGroupStore = create<GroupStoreState>((set, get) => ({
  boardId: null,
  groups: [],

  loadForBoard: (boardId) => {
    if (saveTimer) clearTimeout(saveTimer);
    if (!boardId) {
      set({ boardId: null, groups: [] });
      return;
    }
    set({ boardId, groups: readGroups(boardId) });
  },

  replaceGroups: (groups) => {
    const boardId = get().boardId;
    const next = groups.filter(isCanvasGroup);
    if (boardId) persist(boardId, next);
    set({ groups: next });
  },

  createGroup: (input) => {
    const id = input.id ?? crypto.randomUUID();
    mutate(set, (groups) => [
      ...groups,
      {
        id,
        title: input.title.trim() || "space",
        x: input.x,
        y: input.y,
        width: Math.max(240, input.width),
        height: Math.max(200, input.height),
        noteIds: Array.from(new Set(input.noteIds)),
      },
    ]);
    return id;
  },

  updateGroup: (id, patch) => {
    mutate(set, (groups) => groups.map((group) => {
      if (group.id !== id) return group;
      return {
        ...group,
        ...patch,
        title: patch.title !== undefined ? (patch.title.trim() || group.title) : group.title,
        noteIds: patch.noteIds ? Array.from(new Set(patch.noteIds)) : group.noteIds,
      };
    }));
  },

  deleteGroup: (id) => {
    mutate(set, (groups) => groups.filter((group) => group.id !== id));
  },

  setNoteMembership: (noteIds, groupId) => {
    const idSet = new Set(noteIds);
    mutate(set, (groups) => groups.map((group) => {
      const without = group.noteIds.filter((item) => !idSet.has(item));
      if (group.id === groupId) {
        return { ...group, noteIds: Array.from(new Set([...without, ...noteIds])) };
      }
      if (without.length === group.noteIds.length) return group;
      return { ...group, noteIds: without };
    }));
  },

  forgetNotes: (noteIds) => {
    const idSet = new Set(noteIds);
    mutate(set, (groups) => groups.map((group) => ({
      ...group,
      noteIds: group.noteIds.filter((item) => !idSet.has(item)),
    })));
  },
}));

export function groupContaining(groups: CanvasGroup[], noteId: string): CanvasGroup | undefined {
  return groups.find((group) => group.noteIds.includes(noteId));
}

export function boundsForNotes(
  notes: Array<{ x: number; y: number; width: number; height: number }>,
  padding = SPACE_PADDING,
): { x: number; y: number; width: number; height: number } | null {
  if (notes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const note of notes) {
    minX = Math.min(minX, note.x);
    minY = Math.min(minY, note.y);
    maxX = Math.max(maxX, note.x + note.width);
    maxY = Math.max(maxY, note.y + note.height);
  }
  return {
    x: minX - padding,
    y: minY - padding,
    width: Math.max(1, maxX - minX + padding * 2),
    height: Math.max(1, maxY - minY + padding * 2),
  };
}

export function encloseRects(
  group: CanvasGroup,
  rects: Array<{ x: number; y: number; width: number; height: number }>,
) {
  const tight = boundsForNotes(rects, 0);
  if (!tight) {
    return { x: group.x, y: group.y, width: group.width, height: group.height };
  }
  const fits =
    tight.x >= group.x
    && tight.y >= group.y
    && tight.x + tight.width <= group.x + group.width
    && tight.y + tight.height <= group.y + group.height;
  if (fits) {
    return { x: group.x, y: group.y, width: group.width, height: group.height };
  }
  const padded = boundsForNotes(rects, SPACE_PADDING) ?? tight;
  const minX = Math.min(group.x, padded.x);
  const minY = Math.min(group.y, padded.y);
  const maxX = Math.max(group.x + group.width, padded.x + padded.width);
  const maxY = Math.max(group.y + group.height, padded.y + padded.height);
  return {
    x: minX,
    y: minY,
    width: Math.max(240, maxX - minX),
    height: Math.max(200, maxY - minY),
  };
}

export function groupAtPoint(
  groups: CanvasGroup[],
  x: number,
  y: number,
): CanvasGroup | undefined {
  for (let index = groups.length - 1; index >= 0; index -= 1) {
    const group = groups[index];
    if (x >= group.x && x <= group.x + group.width && y >= group.y && y <= group.y + group.height) {
      return group;
    }
  }
  return undefined;
}
