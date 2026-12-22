import { MediaRemoteProvider } from "@/lib/media-remote-provider";
import { useSession } from "@/lib/auth-client";
import { Board } from "./Board";
import { GuestBoard } from "./GuestBoard";
import { GuestMigrationPrompt } from "../auth/GuestMigrationPrompt";
import { LogoMark } from "../shared/LogoMark";

function LoadingScreen() {
  return (
    <div
      className="min-h-dvh app-surface flex flex-col items-center justify-center gap-3 text-center"
      role="status"
    >
      <LogoMark className="h-12 w-12 motion-safe:animate-pulse" title="" />
      <p className="font-[family-name:var(--font-display)] text-lg">making room for your cards…</p>
    </div>
  );
}

export function SessionRoot() {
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
