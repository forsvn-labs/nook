import { cn } from "@/lib/utils";

/**
 * The Nook tangerine: the same face as the site favicon and the app icon.
 * tools/make-icons.ts draws the file from the approved Brand frame.
 */
export function LogoMark({ className, title = "Nook" }: { className?: string; title?: string }) {
  return (
    <img
      src="/icon-squishy-toy-box.png"
      alt={title}
      draggable={false}
      className={cn("shrink-0 select-none object-contain", className)}
    />
  );
}
