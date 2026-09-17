import { useRoute } from "@/lib/router";
import { useSession } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/shared/LogoMark";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { isConvexConfigured } from "@/lib/convex";

const CURRENT_YEAR = new Date().getFullYear();

export function LandingPage() {
  const { navigate } = useRoute();
  const { data: session } = useSession();
  const isAuthenticated = isConvexConfigured && !!session;

  const goBoard = () => {
    navigate("/");
  };
  const goAuth = () => navigate("/login");

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="w-full border-b-2 border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <LogoMark className="h-9 w-9" />
            <span className="font-[var(--font-display)] text-lg font-medium">Nook</span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle variant="ghost" size="icon" className="h-9 w-9" />
            <Button size="sm" onClick={goBoard}>
              open board
            </Button>
          </div>
        </div>
      </div>

      <section className="mx-auto max-w-3xl px-6 pb-20 pt-16">
        <h1
          className="font-[var(--font-display)] font-medium leading-[1.05] tracking-tight text-foreground"
          style={{
            fontSize: "clamp(2.5rem, 5vw + 1rem, 4rem)",
            fontVariationSettings: "'opsz' 144, 'SOFT' 80",
          }}
        >
          room to think.
        </h1>
        <p className="mt-6 max-w-prose font-[var(--font-body)] text-lg text-muted-foreground">
          A free pasteboard. Drop or paste a picture, a link, a file, or a sentence — it stays as a card you can copy or save.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Button size="lg" onClick={goBoard}>
            open the board
          </Button>
          {!isAuthenticated && isConvexConfigured && (
            <Button size="lg" variant="outline" onClick={goAuth}>
              sign in to sync
            </Button>
          )}
        </div>
        <p className="mt-8 text-sm text-muted-foreground">
          Three boards, fifty cards each. No account required to try it.
        </p>
      </section>

      <footer className="border-t-2 border-border">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-muted-foreground">
          <p>&copy; {CURRENT_YEAR} Nook · by FORSVN</p>
          <button
            type="button"
            onClick={() => navigate("/terms")}
            className="underline-offset-2 transition-colors hover:text-foreground hover:underline"
          >
            terms
          </button>
        </div>
      </footer>
    </div>
  );
}

