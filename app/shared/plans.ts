// Web-only usage limits. There is no paid tier or desktop upsell.

export const PLAN_LIMITS = {
  free: { maxBoards: 3, maxNotesPerBoard: 50 },
} as const;
