import * as React from "react";

import { cn } from "@/lib/utils";

type CardProps = React.ComponentProps<"div"> & {
  /** Upgrade to large surface — 18px radius, shadow-md + secondary offset layer. */
  raised?: boolean;
  /** Make clickable — adds hover lift + shadow-lg. */
  clickable?: boolean;
};

function Card({ className, raised, clickable, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      className={cn(
        "bg-card text-card-foreground border-2 border-border",
        raised ? "rounded-xl shadow-md" : "rounded-[var(--radius)] shadow-sm",
        clickable &&
          "transition-[box-shadow,transform] duration-150 ease-out motion-safe:hover:-translate-x-px motion-safe:hover:-translate-y-px hover:shadow-lg cursor-pointer",
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("flex flex-col gap-2 p-6", className)} {...props} />;
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("font-[family-name:var(--font-display)] font-medium text-xl leading-tight", className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-description" className={cn("text-muted-foreground text-sm", className)} {...props} />;
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("p-6 pt-0", className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn("flex items-center p-6 pt-0", className)} {...props} />;
}

export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle };
