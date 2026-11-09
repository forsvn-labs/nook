import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { IconX } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogPortal = DialogPrimitive.Portal;
export const DialogClose = DialogPrimitive.Close;

export function DialogOverlay({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      className={cn(
        "dialog-overlay fixed inset-0 z-[400] bg-[var(--scrim)]",
        className,
      )}
      {...props}
    />
  );
}

export function DialogContent({
  className,
  children,
  instant = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { instant?: boolean }) {
  return (
    <DialogPortal>
      <DialogOverlay className={instant ? "dialog-panel-instant" : undefined} />
      <DialogPrimitive.Content
        className={cn(
          "dialog-panel fixed left-1/2 top-1/2 z-[500] w-full max-w-[420px] rounded-[var(--radius-xl)] border-2 border-border bg-card p-6 shadow-xl outline-none",
          instant && "dialog-panel-instant",
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-md border-2 border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Close"
        >
          <IconX className="h-4 w-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

export function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1.5 pr-8", className)} {...props} />;
}

export function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn("font-[family-name:var(--font-display)] text-2xl font-medium", className)}
      {...props}
    />
  );
}

export function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description className={cn("text-sm text-muted-foreground", className)} {...props} />
  );
}
