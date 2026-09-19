import { useEffect, useLayoutEffect } from "react";
import { ThemeProvider } from "./lib/theme";
import { ConvexClientProvider, isConvexConfigured } from "./lib/convex";
import { matchPath, RouterProvider, useRoute } from "./lib/router";
import { Toaster } from "./components/ui/sonner";
import { TooltipProvider } from "./components/ui/tooltip";
import { MediaRemoteProvider } from "./lib/media-remote";
import { ErrorBoundary } from "./components/shared/ErrorBoundary";
import { useSession } from "./lib/auth-client";
import { initSyncStore } from "./lib/sync-store";
import { Board } from "./components/board/Board";
import { GuestBoard } from "./components/board/GuestBoard";
import { LandingPage } from "./components/pages/LandingPage";
import { LoginPage } from "./components/auth/LoginPage";
import { GuestMigrationPrompt } from "./components/auth/GuestMigrationPrompt";
import { TermsOfService } from "./components/pages/TermsOfService";
import { RefundPolicy } from "./components/pages/RefundPolicy";
import { ShareUnavailable } from "./components/canvas/ShareUnavailable";
import { LogoMark } from "./components/shared/LogoMark";
import "./index.css";

function LoadingScreen() {
  return (
    <div className="min-h-dvh app-surface flex flex-col items-center justify-center gap-3 text-center" role="status">
      <LogoMark className="h-12 w-12 text-foreground motion-safe:animate-pulse" title="" />
      <p className="font-[var(--font-display)] text-lg">making room for your cards…</p>
    </div>
  );
}

function SessionRoot() {
  const { data: session, isPending } = useSession();

  if (isPending) return <LoadingScreen />;
  if (!session) return <GuestBoard />;

  return (
    <MediaRemoteProvider>
      <GuestMigrationPrompt />
      <Board />
    </MediaRemoteProvider>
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

export function App() {
  useEffect(() => {
    initSyncStore();
  }, []);

  return (
    <ConvexClientProvider>
      <ThemeProvider>
        <TooltipProvider delayDuration={200} skipDelayDuration={300}>
          <Toaster />
          <ErrorBoundary>
            <RouterProvider>
              <AppRoutes />
            </RouterProvider>
          </ErrorBoundary>
        </TooltipProvider>
      </ThemeProvider>
    </ConvexClientProvider>
  );
}
