import { cn } from '@/lib/utils';
import { LogoMark } from './LogoMark';

type ChibiSize = 40 | 80 | 120 | 160;
type ChibiVariant = 'default' | 'holding-notes' | 'peeking' | 'waving';

interface ChibiTigerMarkProps {
  size?: ChibiSize;
  variant?: ChibiVariant;
  className?: string;
  /** Alt text override; default is brand-safe. */
  alt?: string;
}

/**
 * The cozy Nook mark as a handled mascot tile. The raster tiger lives in
 * gitignored public PNGs; this SVG is the committed stand-in so empty states
 * and the landing hero never show a broken image.
 */
export function ChibiTigerMark({
  size = 80,
  variant = 'default',
  className,
  alt = 'Nook tiger mark',
}: ChibiTigerMarkProps) {
  return (
    <span
      data-variant={variant}
      className={cn(
        'inline-flex items-center justify-center rounded-[18%] border-[1.5px] border-border bg-card text-foreground shadow-xs',
        variant === 'waving' &&
          'origin-bottom motion-safe:animate-[tiger-wave_2.4s_ease-in-out_infinite]',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <LogoMark className="h-[72%] w-[72%]" title={alt} />
    </span>
  );
}
