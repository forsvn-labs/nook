import { useRoute } from "@/lib/router";
import { useSession } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/shared/LogoMark";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { isConvexConfigured } from "@/lib/convex-config";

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
    <div className="min-h-dvh canvas-grid text-foreground">
      <div className="mx-auto flex min-h-dvh max-w-[40rem] items-center px-4 py-10 sm:px-6">
        <article className="w-full rounded-[1.5rem] border-2 border-border bg-background p-8 shadow-[var(--shadow-xl)] sm:p-12">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <LogoMark className="h-10 w-10" />
              <span
                className="font-[family-name:var(--font-display)] text-xl font-medium"
                style={{ fontVariationSettings: "'SOFT' 80, 'opsz' 24" }}
              >
                Nook
              </span>
            </div>
            <ThemeToggle variant="outline" size="icon" className="h-10 w-10" />
          </div>

          <h1
            className="mt-10 font-[family-name:var(--font-display)] font-medium tracking-tight text-foreground"
            style={{
              fontSize: "clamp(2.5rem, 5vw + 1rem, 4.25rem)",
              lineHeight: 1.05,
              letterSpacing: "-0.02em",
              fontVariationSettings: "'opsz' 144, 'SOFT' 100",
            }}
          >
            room to think.
          </h1>
          <p className="mt-6 max-w-prose font-[family-name:var(--font-body)] text-lg leading-relaxed text-muted-foreground">
            A free pasteboard. Drop or paste a picture, a link, a file, or a sentence — it stays as a card you can copy or save.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-3">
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

          <p className="mt-6 text-sm text-muted-foreground">
            Nook stays free. If it helps you, you can{' '}
            <a href="https://github.com/sponsors/hungv47" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
              support its maker on GitHub Sponsors
            </a>. Support is optional.
          </p>

          <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t-2 border-border pt-6 text-xs text-muted-foreground">
            <p>&copy; {CURRENT_YEAR} Nook · by FORSVN</p>
            <button
              type="button"
              onClick={() => navigate("/terms")}
              className="underline-offset-2 transition-colors hover:text-foreground hover:underline"
            >
              terms
            </button>
          </footer>
        </article>
      </div>
    </div>
  );
}
