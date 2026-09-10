export { PLAN_LIMITS } from "../shared/plans";

import { authComponent } from "./auth";

export type AuthUser = Awaited<ReturnType<typeof authComponent.getAuthUser>>;

export const NOTE_BOUNDS = {
  x: { min: -100000, max: 100000 },
  y: { min: -100000, max: 100000 },
  width: { min: 50, max: 2000 },
  height: { min: 0, max: 5000 },
  zIndex: { min: 0, max: 1000000 },
} as const;

export function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

export function clampFiniteStrict(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) throw new Error("Invalid number");
  return Math.max(min, Math.min(max, val));
}

export function clampFiniteSafe(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}
