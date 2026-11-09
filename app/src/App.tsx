import { lazy, Suspense, useEffect, useLayoutEffect, type ReactNode } from "react";
import { ThemeProvider } from "./lib/theme";
import { isConvexConfigured } from "./lib/convex-config";
import { matchPath, RouterProvider, useRoute } from "./lib/router";
import { Toaster } from "./components/ui/sonner";
import { TooltipProvider } from "./components/ui/tooltip";
import { ErrorBoundary } from "./components/shared/ErrorBoundary";
import { initSyncStore } from "./lib/sync-store";
import { GuestBoard } from "./components/board/GuestBoard";
import { ShareUnavailable } from "./components/canvas/ShareUnavailable";
import { LogoMark } from "./components/shared/LogoMark";
import "./index.css";

const ConvexClientProvider = lazy(() =>
  import("./lib/convex").then((m) => ({ default: m.ConvexClientProvider })),
);
const SessionRoot = lazy(() =>
  import("./components/board/SessionRoot").then((m) => ({ default: m.SessionRoot })),
);
const LandingPage = lazy(() =>
  import("./components/pages/LandingPage").then((m) => ({ default: m.LandingPage })),
);
const LoginPage = lazy(() =>
  import("./components/auth/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const TermsOfService = lazy(() =>
  import("./components/pages/TermsOfService").then((m) => ({ default: m.TermsOfService })),
);
const RefundPolicy = lazy(() =>
  import("./components/pages/RefundPolicy").then((m) => ({ default: m.RefundPolicy })),
);

function LoadingScreen() {
  return (
    <div className="min-h-dvh app-surface flex flex-col items-center justify-center gap-3 text-center" role="status">
      <LogoMark className="h-12 w-12 text-foreground motion-safe:animate-pulse" title="" />
      <p className="font-[family-name:var(--font-display)] text-lg">making room for your cards…</p>
    </div>
  );
}

function RootRoute() {
  return isConvexConfigured ? <SessionRoot /> : <GuestBoard />;
}

function Redirect({ to = "/" }: { to?: string }) {
  const { navigate } = useRoute();

  useLayoutEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);

  return null;
}

function AppRoutes() {
  const { path } = useRoute();

  if (path === "/") return <RootRoute />;
  if (path === "/home") return <LandingPage />;
  if (path === "/terms") return <TermsOfService />;
  if (path === "/refund") return <RefundPolicy />;
  if (path === "/login") {
    return isConvexConfigured ? <LoginPage /> : <Redirect />;
  }
  if (matchPath("/b/:shareId", path)) return <ShareUnavailable />;

  return <Redirect />;
}

function AppShell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={200} skipDelayDuration={300}>
        <Toaster />
        <ErrorBoundary>
          <RouterProvider>
            <Suspense fallback={<LoadingScreen />}>
              {children}
            </Suspense>
          </RouterProvider>
        </ErrorBoundary>
      </TooltipProvider>
    </ThemeProvider>
  );
}

export function App() {
  useEffect(() => {
    initSyncStore();
  }, []);

  const routes = <AppRoutes />;

  if (!isConvexConfigured) {
    return <AppShell>{routes}</AppShell>;
  }

  return (
    <Suspense fallback={<LoadingScreen />}>
      <ConvexClientProvider>
        <AppShell>{routes}</AppShell>
      </ConvexClientProvider>
    </Suspense>
  );
}
