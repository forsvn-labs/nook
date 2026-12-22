import { cn } from "@/lib/utils";
import { LogoMark } from "./LogoMark";

type ChibiSize = 40 | 80 | 120 | 160;
type ChibiVariant = "default" | "holding-notes" | "peeking" | "waving";

interface ChibiTigerMarkProps {
  size?: ChibiSize;
  variant?: ChibiVariant;
  className?: string;
  /** Alt text override; default is brand-safe. */
  alt?: string;
}

/**
 * The Nook mark as a mascot tile, for empty states.
 */
export function ChibiTigerMark({
  size = 80,
  variant = "default",
  className,
  alt = "Nook",
}: ChibiTigerMarkProps) {
  return (
    <span
      data-variant={variant}
      className={cn(
        "inline-flex items-center justify-center rounded-[18%] border-[1.5px] border-border bg-card text-foreground shadow-xs",
        variant === "waving" &&
          "origin-bottom motion-safe:animate-[tiger-wave_2.4s_ease-in-out_infinite]",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <LogoMark className="h-[72%] w-[72%]" title={alt} />
    </span>
  );
}
