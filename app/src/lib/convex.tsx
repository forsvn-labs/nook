import { ConvexReactClient } from "convex/react";
import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { authClient } from "./auth-client";
import { isConvexConfigured } from "./convex-config";
import type { ReactNode } from "react";

const convexUrl = process.env.BUN_PUBLIC_CONVEX_URL;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

export { isConvexConfigured };

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const client = authClient;
  if (!convex || !client) return <>{children}</>;

  return (
    <ConvexBetterAuthProvider client={convex} authClient={client}>
      {children}
    </ConvexBetterAuthProvider>
  );
}

export { convex };
