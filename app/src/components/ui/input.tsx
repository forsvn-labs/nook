import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 w-full min-w-0 rounded-md border-2 border-input-border bg-input px-3",
        "font-[family-name:var(--font-body)] text-base text-foreground",
        "placeholder:text-muted-foreground",
        "selection:bg-primary selection:text-primary-foreground",
        "transition-[border-color,box-shadow] duration-150 ease-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive",
        "read-only:bg-muted read-only:text-muted-foreground",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted",
        "file:inline-flex file:h-8 file:border-0 file:bg-transparent file:text-sm file:font-medium",
        className,
      )}
      {...props}
    />
  );
}

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn("font-[family-name:var(--font-body)] font-medium text-sm text-foreground mb-2 inline-block", className)}
      {...props}
    />
  );
}

function HelperText({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="helper-text"
      className={cn("font-[family-name:var(--font-body)] text-xs text-muted-foreground mt-2", className)}
      {...props}
    />
  );
}

function ErrorText({ className, children, ...props }: React.ComponentProps<"p">) {
  if (!children) return null;
  return (
    <p
      data-slot="error-text"
      role="alert"
      className={cn("font-[family-name:var(--font-body)] font-medium text-xs text-destructive mt-2 flex items-center gap-1", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export { Input, Label, HelperText, ErrorText };
