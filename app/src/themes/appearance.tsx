import { Fragment, useState, type PropsWithChildren } from "react";
import { IconCheck, IconPalette } from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTheme } from "@/lib/theme";
import { variables, type Chrome, type SkinProps } from "./contract";
import { themes } from "./index";
import { enableSounds, soundsOn } from "./sound";
import { markAsked, readAsked, shouldAsk } from "./preferences";

export function ChromeSlot({ name, children }: PropsWithChildren<{ name: Chrome }>) {
  const Wrapper = useTheme().board.chrome?.[name] ?? Fragment;
  return <Wrapper>{children}</Wrapper>;
}

export function Skin({ item, note, children }: SkinProps) {
  const Component = useTheme().board.skins?.[item];
  return Component ? (
    <Component item={item} note={note}>
      {children}
    </Component>
  ) : (
    children
  );
}

export function ThemePicker() {
  const [opened, setOpened] = useState(false);
  const [asked, setAsked] = useState(readAsked);
  const [sound, setSound] = useState(soundsOn);
  const { board, boardId, choice, choose } = useTheme();
  // Ask on the first board visit only after the board's saved choice is known.
  const first = boardId !== null && shouldAsk(asked, choice);
  const open = opened || first;
  function setOpen(next: boolean) {
    if (!next && !asked) {
      markAsked();
      setAsked(true);
    }
    setOpened(next);
  }
  function pick(id?: string) {
    choose(id);
    setOpen(false);
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="theme-key" aria-label="Board theme" title="Board theme">
          <IconPalette />
        </button>
      </DialogTrigger>
      <DialogContent className="theme-picker">
        <DialogTitle>Board theme</DialogTitle>
        <DialogDescription>
          {first
            ? "Pick a look to start. You can change it any time with the palette button."
            : "Pick a look for this board. Your things stay put."}
        </DialogDescription>
        <div className="theme-options">
          {themes.map((theme) => (
            <button
              key={theme.id}
              type="button"
              data-choice={theme.id}
              aria-pressed={choice === theme.id}
              onClick={() => pick(theme.id)}
            >
              <span
                data-theme={theme.id}
                aria-hidden
                style={{ ...variables(theme), colorScheme: theme.mode }}
              >
                <span className="theme-sample">
                  {theme.Background && <theme.Background />}
                  <span className="sample-tile">
                    <theme.Poster item="video" />
                  </span>
                  <span className="sample-note">Aa</span>
                  <span className="sample-mark">
                    <theme.Mark />
                  </span>
                </span>
              </span>
              {choice === theme.id && <IconCheck aria-hidden size={18} />} {theme.name}
            </button>
          ))}
        </div>
        <button
          className="theme-key"
          aria-pressed={!themes.some((t) => t.id === choice)}
          onClick={() => pick()}
        >
          {!themes.some((t) => t.id === choice) && <IconCheck aria-hidden />}
          <span>Follow system</span>
        </button>
        {board.sound && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => setSound(enableSounds(e.target.checked))}
            />
            Play sounds in this tab
          </label>
        )}
      </DialogContent>
    </Dialog>
  );
}
