import { IconPhoto, IconVideo, IconLink, IconFile } from "@tabler/icons-react";
import type { CardKind } from "@/lib/ingest";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";

const CHIPS: Array<{ id: CardKind | "file"; label: string; icon: typeof IconPhoto }> = [
  { id: "image", label: "image", icon: IconPhoto },
  { id: "video", label: "video", icon: IconVideo },
  { id: "link", label: "link", icon: IconLink },
  { id: "file", label: "file", icon: IconFile },
];

export function DropOverlay({
  active,
  hoverKind,
}: {
  active: boolean;
  hoverKind: CardKind | "file" | null;
}) {
  const { board: theme } = useTheme();
  if (!active) return null;
  return (
    <div className="canvas-drop-overlay pointer-events-none absolute inset-0 z-[280] flex items-center justify-center p-6">
      <div className="canvas-drop-panel flex w-full max-w-2xl flex-col items-center gap-6 rounded-[1.75rem] border-[3px] border-dashed border-border bg-card px-10 py-12 text-center shadow-xl">
        <span className="theme-mascot">
          <theme.Mark />
        </span>
        <p
          className="font-[family-name:var(--font-display)] text-5xl font-medium leading-none text-foreground sm:text-6xl"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 96" }}
        >
          Drop it here
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">{theme.drop}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {CHIPS.map((chip) => {
            const Icon = chip.icon;
            const lit =
              hoverKind === chip.id ||
              (chip.id === "file" &&
                (hoverKind === "document" || hoverKind === "data" || hoverKind === "audio"));
            return (
              <span
                key={chip.id}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-border px-3 py-1.5 text-xs font-medium",
                  lit ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {chip.label}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
