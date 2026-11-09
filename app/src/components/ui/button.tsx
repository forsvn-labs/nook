import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap select-none",
    "rounded-md font-medium",
    "transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "motion-safe:active:scale-[0.97]",
  ].join(" "),
  {
    variants: {
      variant: {
        default: [
          "bg-primary text-primary-foreground border-2 border-border shadow-sm",
          "[@media(hover:hover)_and_(pointer:fine)]:hover:-translate-x-px [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-px hover:shadow-md hover:bg-[var(--yellow-500)]",
        ].join(" "),
        secondary: [
          "bg-secondary text-secondary-foreground border-2 border-border shadow-sm",
          "[@media(hover:hover)_and_(pointer:fine)]:hover:-translate-x-px [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-px hover:shadow-md hover:bg-[var(--pink-400)]",
        ].join(" "),
        destructive: [
          "bg-destructive text-destructive-foreground border-2 border-border shadow-sm",
          "[@media(hover:hover)_and_(pointer:fine)]:hover:-translate-x-px [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-px hover:shadow-md hover:bg-[var(--rust-600)]",
        ].join(" "),
        outline: [
          "bg-background text-foreground border-2 border-border shadow-xs",
          "[@media(hover:hover)_and_(pointer:fine)]:hover:-translate-x-px [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-px hover:shadow-sm hover:bg-muted",
        ].join(" "),
        ghost: [
          "bg-transparent text-foreground border-2 border-transparent",
          "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted",
        ].join(" "),
        link: [
          "bg-transparent text-foreground p-0",
          "underline decoration-[1.5px] underline-offset-4",
          "[@media(hover:hover)_and_(pointer:fine)]:hover:decoration-2 [@media(hover:hover)_and_(pointer:fine)]:hover:text-[var(--ink-700)]",
        ].join(" "),
      },
      size: {
        sm: "h-9 px-3 text-sm",
        default: "h-11 px-4 text-base",
        lg: "h-[52px] px-6 text-lg font-[family-name:var(--font-display)]",
        icon: "h-11 w-11 p-0",
      },
    },
    compoundVariants: (["sm", "default", "lg"] as const).map((size) => ({
      variant: "link" as const,
      size,
      className: "h-auto px-0",
    })),
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
