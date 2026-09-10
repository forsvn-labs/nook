import { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  IconCopy,
  IconDownload,
  IconExternalLink,
  IconFile,
  IconTrash,
} from "@tabler/icons-react";
import type { NoteData, NoteUpdates } from "@/lib/note-context";
import { noteKind } from "@/lib/note-context";
import { StickyNote } from "@/components/notes/StickyNote";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { formatBytes, isDirectFileUrl, youtubeId, vimeoId, labelForMime } from "@/lib/ingest";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { noteJitterDegrees } from "@/lib/canvas-viewport";
import { cn } from "@/lib/utils";
import type { NoteColor } from "@/lib/constants";
import { CardMedia } from "./CardMedia";
import { ResizeHandle } from "./ResizeHandle";
import { addToast } from "@/lib/toast-store";

const SPRING = { type: "spring" as const, stiffness: 420, damping: 28, mass: 1 };

interface CanvasCardProps {
  note: NoteData;
  isHidden?: boolean;
  isDragging?: boolean;
  isTopNote?: boolean;
  isSelected?: boolean;
  isGuest?: boolean;
  onTrash: (noteId: string) => void;
  onBringToFront: (noteId: string) => void;
  onUpdateColor: (noteId: string, color: NoteColor) => void;
  onResize: (noteId: string, width: number, height: number) => void;
  onFetchLink?: (noteId: string, url: string) => void;
  onPatch?: (noteId: string, updates: NoteUpdates) => void;
  onOpenNote?: () => void;
}

export function CanvasCard(props: CanvasCardProps) {
  const kind = noteKind(props.note);
  if (kind === "note") {
    return (
      <div className="relative h-full">
        <StickyNote
          note={props.note}
          isHidden={props.isHidden}
          isDragging={props.isDragging}
          isTopNote={props.isTopNote}
          isSelected={props.isSelected}
          onTrash={props.onTrash}
          onBringToFront={props.onBringToFront}
          onUpdateColor={props.onUpdateColor}
          onPatch={props.onPatch}
          onOpenNote={props.onOpenNote}
        />
        <ResizeHandle note={props.note} onResize={props.onResize} />
      </div>
    );
  }
  return <TypedCard {...props} kind={kind} />;
}

function TypedCard({
  note,
  isHidden,
  isDragging,
  isSelected,
  onTrash,
  onBringToFront,
  onResize,
  onFetchLink,
  kind,
  isGuest,
}: CanvasCardProps & { kind: Exclude<ReturnType<typeof noteKind>, "note"> }) {
  const reduce = useReducedMotion();
  const jitter = noteJitterDegrees(note._id);
  const showPop = Date.now() - note._creationTime < 500;

  const handleClick = useCallback(() => {
    onBringToFront(note._id);
  }, [note._id, onBringToFront]);

  return (
    <motion.div
      className={cn("group relative h-full outline-none", isHidden && "invisible pointer-events-none")}
      initial={showPop && !reduce ? { scale: 0.6, opacity: 0, rotate: jitter } : false}
      animate={{
        scale: isDragging ? 1.04 : 1,
        opacity: 1,
        rotate: isDragging ? jitter * 0.4 : jitter,
      }}
      transition={reduce ? { duration: 0 } : SPRING}
      tabIndex={isHidden ? -1 : 0}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          onTrash(note._id);
        }
      }}
      role="group"
      aria-label={`${kind} card, ${note.title}`}
    >
      <div
        className={cn(
          "flex h-full flex-col overflow-hidden rounded-[var(--radius)] border-[1.5px] border-border bg-card shadow-[var(--shadow-sticky)]",
          isDragging && "shadow-lg",
          isSelected && "ring-2 ring-ring ring-offset-1 ring-offset-background",
        )}
      >
        {kind === "image" && <ImageBody note={note} />}
        {kind === "video" && <VideoBody note={note} />}
        {kind === "audio" && <AudioBody note={note} />}
        {kind === "link" && <LinkBody note={note} onFetchLink={onFetchLink} isGuest={isGuest} />}
        {kind === "document" && <DocumentBody note={note} />}
        {kind === "data" && <DataBody note={note} />}
      </div>
      <button
        type="button"
        className="note-action absolute right-2 top-2 z-20 flex items-center justify-center rounded-md border-[1.5px] border-border bg-card text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100 group-focus-within:opacity-100"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          onTrash(note._id);
        }}
        aria-label="Remove card"
      >
        <IconTrash className="h-3.5 w-3.5" />
      </button>
      <ResizeHandle note={note} onResize={onResize} />
    </motion.div>
  );
}

function KindStamp({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center rounded-full border-[1.5px] border-border bg-card/95 px-2 py-0.5 font-[var(--font-body)] text-[10px] font-medium uppercase tracking-wide text-foreground">
      {children}
    </span>
  );
}

function ImageBody({ note }: { note: NoteData }) {
  const [open, setOpen] = useState(false);
  return (
    <CardMedia noteId={note._id} storageId={note.storageId}>
      {(src) => (
        <>
          <button
            type="button"
            className="relative flex min-h-0 flex-1 items-center justify-center bg-[var(--canvas-bg)]"
            onDoubleClick={(event) => {
              event.stopPropagation();
              setOpen(true);
            }}
            aria-label="Open image"
          >
            {src ? (
              <img src={src} alt={note.fileName ?? note.title} className="h-full w-full object-contain" draggable={false} />
            ) : (
              <p className="text-sm text-muted-foreground">loading picture…</p>
            )}
            <span className="pointer-events-none absolute left-2 top-2">
              <KindStamp>picture</KindStamp>
            </span>
          </button>
          <FileCaption note={note} />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-w-3xl p-2">
              {src && <img src={src} alt={note.fileName ?? note.title} className="max-h-[80vh] w-full object-contain" />}
            </DialogContent>
          </Dialog>
        </>
      )}
    </CardMedia>
  );
}

function VideoBody({ note }: { note: NoteData }) {
  return (
    <CardMedia noteId={note._id} storageId={note.storageId}>
      {(src) => (
        <div className="flex h-full flex-col bg-[var(--ink-950)]">
          <div className="relative min-h-0 flex-1">
            {src ? (
              <video
                src={src}
                controls
                className="h-full w-full object-contain"
                preload="metadata"
                onPointerDown={(event) => event.stopPropagation()}
              />
            ) : (
              <p className="m-auto text-sm text-muted-foreground">loading video…</p>
            )}
            <span className="pointer-events-none absolute left-2 top-2">
              <KindStamp>video</KindStamp>
            </span>
          </div>
          <FileCaption note={note} invert />
        </div>
      )}
    </CardMedia>
  );
}

function AudioBody({ note }: { note: NoteData }) {
  return (
    <CardMedia noteId={note._id} storageId={note.storageId}>
      {(src) => (
        <div className="flex h-full flex-col justify-center gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <KindStamp>audio</KindStamp>
          </div>
          <p className="truncate font-[var(--font-display)] text-sm">{note.fileName ?? note.title}</p>
          {src ? (
            <audio src={src} controls className="w-full" onPointerDown={(event) => event.stopPropagation()} />
          ) : (
            <p className="text-xs text-muted-foreground">loading audio…</p>
          )}
        </div>
      )}
    </CardMedia>
  );
}

function ClickToLoadEmbed({ title, src }: { title: string; src: string }) {
  const [loaded, setLoaded] = useState(false);
  if (!loaded) {
    return (
      <button
        type="button"
        className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-[var(--ink-950)] text-[var(--ink-50)]"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          setLoaded(true);
        }}
      >
        <span className="rounded-full border-[1.5px] border-[var(--ink-50)] px-3 py-1 text-xs uppercase tracking-wide">
          play
        </span>
        <span className="px-3 text-center text-[11px] text-[var(--ink-200)]">loads the video here</span>
      </button>
    );
  }
  return (
    <iframe
      title={title}
      src={src}
      className="aspect-video w-full border-0"
      allow="encrypted-media"
      allowFullScreen
      onPointerDown={(event) => event.stopPropagation()}
    />
  );
}

function LinkBody({
  note,
  onFetchLink,
  isGuest,
}: {
  note: NoteData;
  onFetchLink?: (noteId: string, url: string) => void;
  isGuest?: boolean;
}) {
  const href = note.href ?? note.title;
  const yt = youtubeId(href);
  const vm = vimeoId(href);
  const title = note.unfurlTitle || note.title;
  let host = href;
  try {
    host = new URL(href).hostname.replace(/^www\./, "");
  } catch {
    /* keep href */
  }
  const ytSrc = yt ? `https://www.youtube-nocookie.com/embed/${yt}` : null;
  const vmSrc = vm && !yt ? `https://player.vimeo.com/video/${vm}` : null;
  return (
    <div className="flex h-full flex-col">
      {ytSrc && (isGuest ? (
        <ClickToLoadEmbed title={title} src={ytSrc} />
      ) : (
        <iframe
          title={title}
          src={ytSrc}
          className="aspect-video w-full border-0"
          allow="encrypted-media"
          allowFullScreen
          onPointerDown={(event) => event.stopPropagation()}
        />
      ))}
      {vmSrc && (isGuest ? (
        <ClickToLoadEmbed title={title} src={vmSrc} />
      ) : (
        <iframe
          title={title}
          src={vmSrc}
          className="aspect-video w-full border-0"
          allowFullScreen
          onPointerDown={(event) => event.stopPropagation()}
        />
      ))}
      {!yt && !vm && note.unfurlImage && (
        <img src={note.unfurlImage} alt="" className="h-28 w-full object-cover" />
      )}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <KindStamp>link</KindStamp>
        <div className="flex items-start gap-2">
          {note.unfurlFavicon && (
            <img src={note.unfurlFavicon} alt="" className="mt-0.5 h-4 w-4 rounded-sm" />
          )}
          <div className="min-w-0">
            <p className="line-clamp-2 font-[var(--font-display)] text-sm leading-snug">{title}</p>
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{note.unfurlDescription || host}</p>
          </div>
        </div>
        <div className="mt-auto flex flex-wrap gap-1">
          <Button size="sm" variant="outline" className="h-8 px-2 text-xs" asChild>
            <a href={href} target="_blank" rel="noreferrer" onPointerDown={(e) => e.stopPropagation()}>
              <IconExternalLink className="h-3.5 w-3.5" />
              open
            </a>
          </Button>
          {isDirectFileUrl(href) && onFetchLink && (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 px-2 text-xs"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onFetchLink(note._id, href);
              }}
            >
              Fetch the file
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function DocumentBody({ note }: { note: NoteData }) {
  const [open, setOpen] = useState(false);
  const isPdf = (note.mime ?? "").includes("pdf") || (note.fileName ?? "").toLowerCase().endsWith(".pdf");
  return (
    <CardMedia noteId={note._id} storageId={note.storageId}>
      {(src) => (
        <div className="flex h-full flex-col p-3">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="flex h-12 w-10 items-center justify-center rounded-md border-2 border-border bg-[var(--yellow-50)] dark:bg-[var(--ink-800)]">
              <IconFile className="h-5 w-5" />
            </div>
            <KindStamp>file</KindStamp>
          </div>
          <p className="truncate font-[var(--font-display)] text-sm">{note.fileName ?? note.title}</p>
          <p className="text-xs text-muted-foreground">
            {labelForMime(note.mime ?? "")}
            {note.fileSize ? ` · ${formatBytes(note.fileSize)}` : ""}
          </p>
          <div className="mt-auto flex gap-1">
            {src && (
              <Button size="sm" variant="outline" className="h-8 px-2 text-xs" asChild>
                <a href={src} download={note.fileName} onPointerDown={(e) => e.stopPropagation()}>
                  <IconDownload className="h-3.5 w-3.5" />
                  download
                </a>
              </Button>
            )}
            {isPdf && src && (
              <Button
                size="sm"
                variant="ghost"
                className="h-8 px-2 text-xs"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(true);
                }}
              >
                preview
              </Button>
            )}
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-w-3xl p-2">
              {src && <iframe title={note.fileName ?? "PDF"} src={src} className="h-[70vh] w-full rounded-md border-0" />}
            </DialogContent>
          </Dialog>
        </div>
      )}
    </CardMedia>
  );
}

function DataBody({ note }: { note: NoteData }) {
  const formatted = note.textPreview || "";
  return (
    <CardMedia noteId={note._id} storageId={note.storageId}>
      {(src) => <DataBytes note={note} src={src} formatted={formatted} />}
    </CardMedia>
  );
}

function DataBytes({
  note,
  src,
  formatted,
}: {
  note: NoteData;
  src: string | null;
  formatted: string;
}) {
  const fallback = note.description || formatted;
  const [raw, setRaw] = useState(fallback);
  useEffect(() => {
    if (!src) {
      setRaw(fallback);
      return;
    }
    let cancelled = false;
    void fetch(src)
      .then((response) => response.text())
      .then((text) => {
        if (!cancelled) setRaw(text);
      })
      .catch(() => {
        if (!cancelled) setRaw(fallback);
      });
    return () => {
      cancelled = true;
    };
  }, [src, fallback]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      addToast({ title: "copied", variant: "success" });
    } catch {
      addToast({ title: "couldn't copy just now", variant: "warning" });
    }
  };
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-border px-3 py-2">
        <Badge variant="outline">{labelForMime(note.mime ?? "text/plain")}</Badge>
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground hover:text-foreground"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            void copy();
          }}
        >
          <IconCopy className="h-3.5 w-3.5" />
          copy
        </button>
      </div>
      <Tabs defaultValue="preview" className="flex min-h-0 flex-1 flex-col px-3 pb-3">
        <TabsList className="h-9 self-start">
          <TabsTrigger value="preview">preview</TabsTrigger>
          <TabsTrigger value="raw">raw</TabsTrigger>
        </TabsList>
        <TabsContent value="preview" className="mt-2 min-h-0 flex-1">
          <ScrollArea className="h-full">
            <pre className="p-1 font-[var(--font-mono)] text-[11px] leading-relaxed text-foreground/80">
              {formatted.slice(0, 4000) || "// empty"}
            </pre>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="raw" className="mt-2 min-h-0 flex-1">
          <ScrollArea className="h-full">
            <pre className="p-1 font-[var(--font-mono)] text-[11px] leading-relaxed text-foreground/80">
              {raw || "// empty"}
            </pre>
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function FileCaption({ note, invert = false }: { note: NoteData; invert?: boolean }) {
  return (
    <p
      className={cn(
        "truncate border-t-[1.5px] border-border px-3 py-1.5 text-[11px]",
        invert ? "border-white/15 bg-[var(--ink-950)] text-[var(--ink-200)]" : "bg-card text-muted-foreground",
      )}
    >
      {note.fileName ?? note.title}
      {note.fileSize ? ` · ${formatBytes(note.fileSize)}` : ""}
    </p>
  );
}
