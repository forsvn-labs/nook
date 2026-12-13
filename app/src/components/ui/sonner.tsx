import { Toaster as Sonner, type ToasterProps } from "sonner";
import { useTheme } from "@/lib/theme";

export function Toaster(props: ToasterProps) {
  const { theme } = useTheme();
  return (
    <Sonner
      theme={theme}
      offset={{ bottom: 105 }}
      mobileOffset={{ bottom: 132 }}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group rounded-[var(--radius)] border-2 border-border bg-card text-foreground shadow-lg font-[family-name:var(--font-body)]",
          title: "text-sm font-medium",
          description: "text-xs text-muted-foreground",
          actionButton:
            "rounded-md border-2 border-border bg-primary text-primary-foreground px-2 py-1 text-xs",
        },
      }}
      {...props}
    />
  );
}
