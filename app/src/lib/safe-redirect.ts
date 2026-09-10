/**
 * Validates that a redirect path is safe (same-origin relative path).
 * Prevents open redirect attacks via protocol-relative URLs or scheme URLs.
 */
export function isSafeRedirect(path: string): boolean {
  if (!path.startsWith("/")) return false;
  if (path.startsWith("//")) return false;
  if (path.includes(":") && path.indexOf(":") < path.indexOf("/", 1)) return false;
  return true;
}
