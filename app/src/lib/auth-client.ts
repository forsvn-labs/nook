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

function deriveConvexSiteUrl(convexUrl: string) {
  // Better Auth routes are served from the `.convex.site` domain (Convex HTTP router).
  if (convexUrl.includes(".convex.site")) return convexUrl;
  if (convexUrl.includes(".convex.cloud")) return convexUrl.replace(".cloud", ".site");

  const explicit = hasProcess ? process.env.BUN_PUBLIC_CONVEX_SITE_URL : undefined;
  if (explicit) return explicit;

  throw new Error(
    `Cannot derive Convex site URL from BUN_PUBLIC_CONVEX_URL="${convexUrl}". ` +
      `Set BUN_PUBLIC_CONVEX_SITE_URL to your ".convex.site" origin (e.g. "https://<deployment>.convex.site").`,
  );
}

const convexUrl = process.env.BUN_PUBLIC_CONVEX_URL;

function useGuestSession() {
  return { data: null, isPending: false, error: null };
}

const configuredClient = convexUrl
  ? createAuthClient({
      baseURL: deriveConvexSiteUrl(convexUrl),
      plugins: [convexClient(), crossDomainClient(), magicLinkClient()],
    })
  : null;

export const authClient = configuredClient;

type ConfiguredClient = NonNullable<typeof configuredClient>;

export const useSession = configuredClient ? configuredClient.useSession : useGuestSession;

function guestAuthThrow(): never {
  throw new Error("Auth is not configured");
}

// SAFETY: guest builds never call these; LoginPage and UserMenu mount only when Convex is set.
const guestSignIn = new Proxy({} as ConfiguredClient["signIn"], {
  get: () => guestAuthThrow,
});
// SAFETY: same guest invariant as guestSignIn; signOut is only used from UserMenu.
const guestSignOut = new Proxy(guestAuthThrow as ConfiguredClient["signOut"], {
  apply: () => guestAuthThrow(),
});

export const signIn = configuredClient?.signIn ?? guestSignIn;
export const signOut = configuredClient?.signOut ?? guestSignOut;
