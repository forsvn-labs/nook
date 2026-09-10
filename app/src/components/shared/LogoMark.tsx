import React from "react";
import { cn } from "@/lib/utils";

type LogoMarkProps = Omit<React.SVGProps<SVGSVGElement>, "viewBox" | "xmlns"> & {
  title?: string;
};

/**
 * Nook brand v3 mark — the simplified nook: a rounded sheltering arch with a
 * warm face (two eye-dots + a smile) tucked inside. The arch body inherits
 * `currentColor` so the mark adapts across light/dark themes and over hero overlays.
 * Face features use `--card` / `--background` so the eyes + smile read as warm
 * cream in both themes.
 */
export function LogoMark({ className, title = "Nook", ...rest }: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : "presentation"}
      className={cn("shrink-0", className)}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      <path
        fill="currentColor"
        d="M16 86V48C16 24 30.4 9 50 9s34 15 34 39v38H16Z"
      />
      <circle cx="38" cy="57" r="4.5" fill="var(--card)" />
      <circle cx="62" cy="57" r="4.5" fill="var(--card)" />
      <path
        d="M43 70Q50 76 57 70"
        stroke="var(--card)"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
