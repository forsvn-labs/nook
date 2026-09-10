import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({
  className,
  variant = "outline",
  ...props
}: React.ComponentProps<"span"> & {
  variant?: "default" | "secondary" | "destructive" | "outline";
}) {
  const styles = {
    default: "bg-primary text-primary-foreground",
    secondary: "bg-secondary text-secondary-foreground",
    destructive: "bg-destructive text-destructive-foreground",
    outline: "bg-transparent text-foreground",
  }[variant];
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex h-[22px] items-center rounded-full border-[1.5px] border-border px-2 text-xs font-medium tracking-wide",
        styles,
        className,
      )}
      {...props}
    />
  );
}
