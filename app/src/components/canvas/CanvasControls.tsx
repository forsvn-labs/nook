import { useCallback, useEffect, useRef } from 'react';
import {
  IconClipboard,
  IconFile,
  IconFocusCentered,
  IconHelp,
  IconMinus,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSun,
} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarTrigger,
} from '@/components/ui/menubar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Kbd } from '@/components/ui/kbd';
import { Separator } from '@/components/ui/separator';
import { useCanvasStore } from '@/lib/canvas-store';
import { clampZoom } from '@/lib/canvas-viewport';
import { DEFAULT_CANVAS, ZOOM_STEP } from '@/lib/constants';
import { zoomAnchoredPan } from '@/lib/utils';
import { useTheme } from '@/lib/theme';

const controlButton = 'canvas-control-button h-10 w-10 p-0 rounded-md';

const THEME_ICON = {
  light: IconSun,
  dark: IconMoon,
} as const;

const THEME_LABEL = {
  light: 'light',
  dark: 'dark',
} as const;

interface CanvasControlsProps {
  onAddNote: () => void;
  onFitToScreen: () => void;
  onPaste: () => void;
  onChooseFiles: () => void;
  onOpenCommand: () => void;
  isCreating?: boolean;
  pasteBusy?: boolean;
}

export function CanvasControls({
  onAddNote,
  onFitToScreen,
  onPaste,
  onChooseFiles,
  onOpenCommand,
  isCreating = false,
  pasteBusy = false,
}: CanvasControlsProps) {
  const setCanvas = useCanvasStore((state) => state.setCanvas);
  const { theme, toggleTheme } = useTheme();
  const zoomSpanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const update = (zoom: number) => {
      if (zoomSpanRef.current) zoomSpanRef.current.textContent = `${Math.round(zoom * 100)}%`;
    };
    update(useCanvasStore.getState().zoom);
    return useCanvasStore.subscribe((state, previous) => {
      if (state.zoom !== previous.zoom) update(state.zoom);
    });
  }, []);

  const zoomToCenter = useCallback((nextZoom: number) => {
    const { zoom, panX, panY } = useCanvasStore.getState();
    const clampedZoom = clampZoom(nextZoom);
    const anchorX = window.innerWidth / 2;
    const anchorY = window.innerHeight / 2;
    setCanvas({
      zoom: clampedZoom,
      ...zoomAnchoredPan(anchorX, anchorY, zoom, clampedZoom, panX, panY),
    });
  }, [setCanvas]);

  const ThemeIcon = THEME_ICON[theme];

  return (
    <>
      <div className="absolute left-4 top-4 z-30 hidden md:block">
        <Menubar>
          <MenubarMenu>
            <MenubarTrigger>add</MenubarTrigger>
            <MenubarContent>
              <MenubarItem onSelect={onPaste}>
                paste
                <MenubarShortcut>⌘V</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onSelect={onChooseFiles}>choose files</MenubarItem>
              <MenubarSeparator />
              <MenubarItem onSelect={onAddNote}>
                empty note
                <MenubarShortcut>N</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>view</MenubarTrigger>
            <MenubarContent>
              <MenubarItem onSelect={onFitToScreen}>
                fit cards
                <MenubarShortcut>0</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onSelect={onOpenCommand}>
                command palette
                <MenubarShortcut>⌘K</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </div>

      <div
        className="absolute bottom-4 left-3 z-30 flex items-center rounded-[var(--radius-lg)] border-2 border-border bg-card p-1 shadow-lg sm:bottom-6 sm:left-6"
        aria-label="Canvas view controls"
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={controlButton}
              onClick={() => zoomToCenter(useCanvasStore.getState().zoom - ZOOM_STEP)}
              aria-label="Zoom out"
            >
              <IconMinus aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom out (−)</TooltipContent>
        </Tooltip>
        <button
          type="button"
          className="h-10 min-w-14 rounded-md px-2 font-[var(--font-mono)] text-xs tabular-nums text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() => setCanvas({ ...DEFAULT_CANVAS })}
          title="Reset zoom to 100%"
          aria-label="Reset zoom to 100%"
        >
          <span ref={zoomSpanRef}>100%</span>
        </button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={controlButton}
              onClick={() => zoomToCenter(useCanvasStore.getState().zoom + ZOOM_STEP)}
              aria-label="Zoom in"
            >
              <IconPlus aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Zoom in (+)</TooltipContent>
        </Tooltip>
        <Separator orientation="vertical" className="mx-1 h-5" />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={controlButton}
              onClick={onFitToScreen}
              aria-label="Fit cards to view"
            >
              <IconFocusCentered aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Fit cards (0)</TooltipContent>
        </Tooltip>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={`${controlButton} hidden sm:inline-flex`}
              title="Canvas shortcuts"
              aria-label="Canvas shortcuts"
            >
              <IconHelp aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-72 p-3">
            <p className="font-[var(--font-display)] text-base font-medium">move around your canvas</p>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <dt>Paste</dt><dd><Kbd>⌘V</Kbd></dd>
              <dt>Command palette</dt><dd><Kbd>⌘K</Kbd></dd>
              <dt>New note</dt><dd><Kbd>N</Kbd></dd>
              <dt>Pan</dt><dd><Kbd>Space</Kbd> + drag</dd>
              <dt>Move the view</dt><dd>arrows</dd>
              <dt>Zoom</dt><dd><Kbd>+</Kbd> / <Kbd>−</Kbd></dd>
              <dt>Fit cards</dt><dd><Kbd>0</Kbd></dd>
            </dl>
          </DropdownMenuContent>
        </DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={controlButton}
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme; current theme is ${THEME_LABEL[theme]}`}
            >
              <ThemeIcon aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Theme</TooltipContent>
        </Tooltip>
      </div>

      <div className="absolute bottom-20 right-3 z-30 flex items-center gap-2 sm:bottom-6 sm:right-6">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="hidden h-12 w-12 rounded-[var(--radius-lg)] shadow-lg sm:inline-flex"
              onClick={onOpenCommand}
              aria-label="Open command palette"
            >
              <IconSearch aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Command palette (⌘K)</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-[var(--radius-lg)] px-4 shadow-lg"
              onClick={onPaste}
              disabled={pasteBusy}
              aria-label="Paste"
            >
              <IconClipboard aria-hidden />
              <span className="hidden sm:inline">paste</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Paste (⌘V)</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-12 w-12 rounded-[var(--radius-lg)] shadow-lg"
              onClick={onChooseFiles}
              aria-label="Choose files"
            >
              <IconFile aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Choose files</TooltipContent>
        </Tooltip>
        <Button
          type="button"
          onClick={onAddNote}
          disabled={isCreating}
          className="h-12 rounded-[var(--radius-lg)] px-4 shadow-lg"
          title="Add note (N)"
          aria-label={isCreating ? 'Adding note' : 'Add note'}
        >
          <IconPlus aria-hidden />
          <span className="hidden sm:inline">note</span>
        </Button>
      </div>
    </>
  );
}
