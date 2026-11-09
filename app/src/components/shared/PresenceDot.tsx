import { cn } from '@/lib/utils';

interface PresenceDotProps {
  initials: string;
  /** Optional: full name for tooltip/aria. */
  name?: string;
  size?: number;
  className?: string;
}

export function PresenceDot({ initials, name, size = 24, className }: PresenceDotProps) {
  const cleaned = initials.slice(0, 2).toUpperCase();
  return (
    <span
      role="img"
      aria-label={name ?? `${cleaned} presence`}
      title={name}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      className={cn(
        'inline-flex items-center justify-center rounded-full border-2 border-border',
        'bg-secondary text-secondary-foreground',
        'font-[family-name:var(--font-body)] font-medium leading-none',
        className,
      )}
    >
      {cleaned}
    </span>
  );
}
