import { useRoute } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "./ThemeToggle";
import { LogoMark } from "./LogoMark";
import { ScreenShell } from "./ScreenShell";

const CURRENT_YEAR = new Date().getFullYear();

export function LegalPageLayout({
  title,
  effectiveDate,
  children,
}: {
  title: string;
  effectiveDate: string;
  children: React.ReactNode;
}) {
  const { navigate } = useRoute();

  return (
    <ScreenShell
      header={
        <>
          <button
            onClick={() => navigate("/")}
            aria-label="Go to board"
            className="flex items-center gap-3 text-foreground transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
          >
            <LogoMark className="h-9 w-9" />
            <span className="font-[family-name:var(--font-display)] text-lg font-medium">Nook</span>
          </button>
          <div className="flex items-center gap-3">
            <ThemeToggle variant="ghost" size="icon" className="h-9 w-9" />
            <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
              Back to board
            </Button>
          </div>
        </>
      }
    >
      <article className="mx-auto max-w-3xl px-6 pt-16 pb-20">
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-medium mb-2 text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground mb-10">Effective date: {effectiveDate}</p>

        <div className="space-y-8 text-base leading-relaxed text-foreground [&_h2]:font-[family-name:var(--font-display)] [&_h2]:font-medium [&_h2]:text-xl [&_h2]:text-foreground [&_h2]:mb-3 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-[var(--ink-700)]">
          {children}
        </div>
      </article>

      <footer className="border-t-2 border-border bg-background">
        <div className="mx-auto max-w-6xl px-6 py-6">
          <p className="text-xs text-muted-foreground text-center">&copy; {CURRENT_YEAR} Nook. All rights reserved.</p>
        </div>
      </footer>
    </ScreenShell>
  );
}
