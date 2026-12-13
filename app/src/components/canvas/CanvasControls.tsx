import { useCallback, useEffect, useRef, useState } from "react";
import {
  IconClipboard,
  IconFocusCentered,
  IconFolderPlus,
  IconMinus,
  IconPhoto,
  IconPlus,
  IconSearch,
  IconNote,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { getLiveViewport, subscribeLiveViewport, useCanvasStore } from "@/lib/canvas-store";
import { clampZoom } from "@/lib/canvas-viewport";
import { DEFAULT_CANVAS, ZOOM_STEP } from "@/lib/constants";
import { zoomAnchoredPan } from "@/lib/utils";
import { ChromeSlot, ThemePicker } from "@/themes/appearance";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const controlButton = "canvas-control-button h-10 w-10 p-0 rounded-md";

interface CanvasControlsProps {
  onSearch: () => void;
  onChooseFiles: () => void;
  onAddNote: () => void;
  onFitToScreen: () => void;
  onPaste: () => void;
  onCreateSpace?: () => void;
  isCreating?: boolean;
  pasteBusy?: boolean;
}

export function CanvasControls({
  onAddNote,
  onFitToScreen,
  onPaste,
  onCreateSpace,
  isCreating = false,
  pasteBusy = false,
  onSearch,
  onChooseFiles,
}: CanvasControlsProps) {
  const setCanvas = useCanvasStore((state) => state.setCanvas);
  const [adding, setAdding] = useState(false);
  const zoomSpanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const update = (zoom: number) => {
      if (zoomSpanRef.current) zoomSpanRef.current.textContent = `${Math.round(zoom * 100)}%`;
    };
    update(useCanvasStore.getState().zoom);
    return subscribeLiveViewport((viewport) => update(viewport.zoom));
  }, []);

  const zoomToCenter = useCallback(
    (nextZoom: number) => {
      const { zoom, panX, panY } = getLiveViewport();
      const clampedZoom = clampZoom(nextZoom);
      const anchorX = window.innerWidth / 2;
      const anchorY = window.innerHeight / 2;
      setCanvas({
        zoom: clampedZoom,
        ...zoomAnchoredPan(anchorX, anchorY, zoom, clampedZoom, panX, panY),
      });
    },
    [setCanvas],
  );

  return (
    <>
      <div className="theme-search" data-canvas-chrome>
        <ChromeSlot name="search">
          <button className="theme-key" onClick={onSearch} aria-label="Search">
            <IconSearch />
            <span>Search</span>
            <small>{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"} K</small>
          </button>
        </ChromeSlot>
        <ThemePicker />
      </div>
      <ChromeSlot name="zoom">
        <div className="theme-key theme-zoom" data-canvas-chrome aria-label="Canvas view controls">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={controlButton}
                onClick={() => zoomToCenter(getLiveViewport().zoom - ZOOM_STEP)}
                aria-label="Zoom out"
              >
                <IconMinus aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Zoom out (−)</TooltipContent>
          </Tooltip>
          <button
            type="button"
            className="h-10 min-w-14 rounded-md px-2 font-[family-name:var(--font-mono)] text-xs tabular-nums text-muted-foreground hover:bg-muted hover:text-foreground"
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
                onClick={() => zoomToCenter(getLiveViewport().zoom + ZOOM_STEP)}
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
        </div>
      </ChromeSlot>
      <ChromeSlot name="add">
        <div className="theme-add" data-canvas-chrome>
          <Dialog open={adding} onOpenChange={setAdding}>
            <DialogTrigger asChild>
              <button className="theme-key theme-action">
                <IconPlus /> Add
              </button>
            </DialogTrigger>
            <DialogContent className="add-sheet">
              <DialogTitle>Add to this nook</DialogTitle>
              <DialogDescription>
                Paste a link or text, or pick a file from your device.
              </DialogDescription>
              <button
                className="theme-key theme-action"
                onClick={() => {
                  setAdding(false);
                  onPaste();
                }}
              >
                Paste from clipboard
              </button>
              <button
                className="theme-key"
                onClick={() => {
                  setAdding(false);
                  onChooseFiles();
                }}
              >
                Choose a file
              </button>
              <button
                className="theme-key"
                onClick={() => {
                  setAdding(false);
                  onAddNote();
                }}
              >
                Write a note
              </button>
            </DialogContent>
          </Dialog>
          <button
            className="theme-key"
            onClick={onChooseFiles}
            aria-label="Add a file"
            title="Choose a file"
          >
            <IconPhoto />
          </button>
          <Button
            type="button"
            variant="outline"
            className="theme-key"
            onClick={onPaste}
            disabled={pasteBusy}
            aria-label="Paste"
          >
            <IconClipboard aria-hidden />
          </Button>
          {onCreateSpace && (
            <Button
              type="button"
              variant="outline"
              className="theme-key"
              onClick={onCreateSpace}
              aria-label="New drop space"
              title="New drop space"
            >
              <IconFolderPlus aria-hidden />
            </Button>
          )}
          <Button
            type="button"
            onClick={onAddNote}
            disabled={isCreating}
            className="theme-key"
            title="Add note (N)"
            aria-label={isCreating ? "Adding note" : "Add note"}
          >
            <IconNote aria-hidden />
          </Button>
        </div>
      </ChromeSlot>
    </>
  );
}
