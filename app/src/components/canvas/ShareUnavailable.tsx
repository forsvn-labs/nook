import { ScreenShell } from '@/components/shared/ScreenShell';
import { Button } from '@/components/ui/button';
import { LogoMark } from '@/components/shared/LogoMark';
import { useRoute } from '@/lib/router';

export function ShareUnavailable() {
  const { navigate } = useRoute();
  return (
    <ScreenShell
      header={
        <>
          <LogoMark className="h-8 w-8 text-foreground" />
          <span className="font-[var(--font-display)] text-base text-foreground">Nook</span>
        </>
      }
    >
      <div className="mx-auto w-full max-w-lg px-6 pt-24 pb-20 text-center">
        <h1 className="font-[var(--font-display)] text-[clamp(1.75rem,4vw+1rem,2.5rem)] leading-tight text-foreground">
          this board's not here anymore.
        </h1>
        <p className="mx-auto mt-5 max-w-sm text-base text-muted-foreground">
          it may have been deleted or the link expired.
        </p>
        <div className="mt-10 flex justify-center">
          <Button size="default" onClick={() => navigate('/')}>
            try in browser
          </Button>
        </div>
      </div>
    </ScreenShell>
  );
}
