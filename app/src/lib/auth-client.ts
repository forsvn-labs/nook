import { createAuthClient } from "better-auth/react";
import { convexClient, crossDomainClient } from "@convex-dev/better-auth/client/plugins";
import { magicLinkClient } from "better-auth/client/plugins";

// Bun substitutes `process.env.BUN_PUBLIC_*` literals at build time, so those reads
// compile to string literals and work in the browser with no `process` dependency.
// Non-public `process.env.*` reads (NODE_ENV, BUN_ENV, BUN_TEST) are live references.
// `src/index.html` polyfills `window.process = { env: {} }` so they evaluate to undefined
// instead of crashing; this guard is a belt-and-braces backstop if that polyfill is ever
// removed or blocked by CSP.
const hasProcess = typeof process !== "undefined" && !!process.env;

const isTest =
  hasProcess &&
  (process.env.NODE_ENV === "test" ||
    process.env.BUN_ENV === "test" ||
    process.env.BUN_TEST === "1");

function deriveConvexSiteUrl(convexUrl: string) {
  // Better Auth routes are served from the `.convex.site` domain (Convex HTTP router).
  if (convexUrl.includes(".convex.site")) return convexUrl;
  if (convexUrl.includes(".convex.cloud")) return convexUrl.replace(".cloud", ".site");

  const explicit = process.env.BUN_PUBLIC_CONVEX_SITE_URL;
  if (explicit) return explicit;

  throw new Error(
    `Cannot derive Convex site URL from BUN_PUBLIC_CONVEX_URL="${convexUrl}". ` +
      `Set BUN_PUBLIC_CONVEX_SITE_URL to your ".convex.site" origin (e.g. "https://<deployment>.convex.site").`,
  );
}

const convexUrl = process.env.BUN_PUBLIC_CONVEX_URL;
const siteUrl = (() => {
  if (!convexUrl) {
    if (isTest) return "http://localhost:3002";
    return typeof window === "undefined" ? "http://localhost:3002" : window.location.origin;
  }
  return deriveConvexSiteUrl(convexUrl);
})();

export const authClient = createAuthClient({
  baseURL: siteUrl,
  plugins: [convexClient(), crossDomainClient(), magicLinkClient()],
});

function useGuestSession() {
  return { data: null, isPending: false, error: null };
}

export const useSession = convexUrl ? authClient.useSession : useGuestSession;
export const { signIn, signOut } = authClient;
