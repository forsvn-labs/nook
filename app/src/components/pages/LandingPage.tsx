import type { ReactNode } from "react";
import { useRoute } from "@/lib/router";
import { useSession } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { LogoMark } from "@/components/shared/LogoMark";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { isConvexConfigured } from "@/lib/convex";
import { LandingHeroCanvas } from "./LandingHeroCanvas";
import { Kbd } from "@/components/ui/kbd";

const CURRENT_YEAR = new Date().getFullYear();

export function LandingPage() {
  const { navigate } = useRoute();
  const { data: session } = useSession();
  const isAuthenticated = isConvexConfigured && !!session;

  const goTry = () => {
    navigate("/");
  };
  const goAuth = () => navigate("/login");

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="w-full border-b-2 border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <button
            type="button"
            onClick={() => navigate("/home")}
            className="flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Nook home"
          >
            <LogoMark className="h-9 w-9" />
            <span className="font-[var(--font-display)] text-lg font-medium">Nook</span>
          </button>
          <div className="flex items-center gap-3">
            <ThemeToggle variant="ghost" size="icon" className="h-9 w-9" />
            {isAuthenticated ? (
              <Button size="sm" onClick={goTry}>
                open app
              </Button>
            ) : isConvexConfigured ? (
              <button
                type="button"
                onClick={goAuth}
                className="rounded-md px-1 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                sign in →
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-14 pt-16 md:grid-cols-2 md:pb-20 md:pt-24">
        <div>
          <Badge variant="outline" className="mb-5">
            drop anything · stay on the board
          </Badge>
          <h1
            className="font-[var(--font-display)] font-medium leading-[1.05] tracking-tight text-foreground"
            style={{
              fontSize: "clamp(2.5rem, 5vw + 1rem, 4.5rem)",
              fontVariationSettings: "'opsz' 144, 'SOFT' 80",
            }}
          >
            room to think.
          </h1>
          <p className="mt-6 max-w-prose font-[var(--font-body)] text-lg text-muted-foreground md:text-xl">
            Paste or drop a picture, a link, a file, a thought. It becomes a card on an infinite canvas — and it stays there.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {["picture", "link", "file", "thought"].map((chip) => (
              <span
                key={chip}
                className="rounded-full border-[1.5px] border-border bg-card px-3 py-1 text-xs font-medium text-foreground"
              >
                {chip}
              </span>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Button size="lg" onClick={goTry}>
              try in browser
            </Button>
            {!isAuthenticated && isConvexConfigured && (
              <Button size="lg" variant="outline" onClick={goAuth}>
                sign in to save
              </Button>
            )}
          </div>
          <p className="mt-5 hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
            or drop something on the board to the right. <Kbd>⌘V</Kbd> works too.
          </p>
        </div>

        <LandingHeroCanvas />
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <Separator className="mb-14" />
        <div className="grid gap-10 md:grid-cols-3 md:gap-12">
          <SubSection title="what it is">
            Nook is a spatial pasteboard. You drop a picture, a URL, a document, or a sentence, and it becomes a card you can drag until the shape of your thinking shows up. No folders, no threads, no forced structure.
          </SubSection>
          <SubSection title="who made it">
            A tiny studio called FORSVN. Built by one person because the existing tools either turned every idea into a download, or buried it in a database. Nook is a board for people who still think with their hands.
          </SubSection>
          <SubSection title="pricing">
            Nook is free on the web. Three boards, fifty cards each. Try it in your browser with no account, then sign in when you want your boards saved and synced.
          </SubSection>
        </div>
      </section>

      <footer className="border-t-2 border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-muted-foreground">
          <p>&copy; {CURRENT_YEAR} Nook &middot; by FORSVN</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate("/terms")}
              className="underline-offset-2 transition-colors hover:text-foreground hover:underline"
            >
              terms
            </button>
            <a
              href="mailto:hung@forsvn.com"
              className="underline-offset-2 transition-colors hover:text-foreground hover:underline"
            >
              hung@forsvn.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function SubSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 font-[var(--font-display)] text-xl font-medium text-foreground">
        {title}
      </h2>
      <p className="font-[var(--font-body)] text-base leading-relaxed text-muted-foreground">
        {children}
      </p>
    </div>
  );
}
