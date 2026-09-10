import { Button } from '@/components/ui/button';
import { IconSun, IconMoon } from '@tabler/icons-react';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  className?: string;
  variant?: 'default' | 'ghost' | 'outline';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

const THEME_CONFIG = {
  light: { icon: IconSun, label: 'Light', iconClass: 'h-4 w-4 text-foreground' },
  dark: { icon: IconMoon, label: 'Dark', iconClass: 'h-4 w-4 text-foreground' },
} as const;

export function ThemeToggle({ className, variant = 'outline', size = 'sm' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isCompact = size === 'icon';

  const config = THEME_CONFIG[theme];
  const ThemeIcon = config.icon;
  const nextLabel = theme === 'light' ? 'Dark' : 'Light';

  return (
    <Button
      variant={variant}
      size={size}
      className={cn(
        className,
        "relative overflow-hidden rounded-full border border-border bg-background text-foreground shadow-xs",
        "hover:bg-muted hover:border-border transition-[background-color,border-color,box-shadow]"
      )}
      title={`Switch to ${nextLabel} theme`}
      aria-label={`Switch to ${nextLabel} theme`}
      onClick={toggleTheme}
    >
      <div className={cn("flex items-center gap-2", isCompact && "gap-0")}>
        <span
          className={cn(
            "inline-flex h-6 w-6 items-center justify-center rounded-full text-foreground",
            isCompact && "h-7 w-7"
          )}
        >
          <ThemeIcon className={config.iconClass} />
        </span>
        {!isCompact && (
          <span className="text-xs font-medium hidden sm:inline">
            {config.label}
          </span>
        )}
      </div>
    </Button>
  );
}
