import * as React from "react";
import { cn } from "@/lib/utils";

export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "pointer-events-none inline-flex h-5 min-w-5 select-none items-center justify-center gap-1 rounded-[6px] border-[1.5px] border-border bg-muted px-1.5 font-[family-name:var(--font-mono)] text-[11px] leading-none text-foreground shadow-xs",
        className,
      )}
      {...props}
    />
  );
}
