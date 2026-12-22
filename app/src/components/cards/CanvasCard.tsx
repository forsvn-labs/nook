import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  IconCheck,
  IconExternalLink,
  IconFile,
  IconTrash,
  IconPlayerPlayFilled,
  IconPlayerPauseFilled,
  IconMapPinFilled,
} from "@tabler/icons-react";
import { useUIStore } from "@/lib/store";
import type { NoteData, NoteUpdates } from "@/lib/note-context";
import { noteKind } from "@/lib/note-context";
import { StickyNote } from "@/components/notes/StickyNote";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { formatBytes, isDirectFileUrl, youtubeId, vimeoId, labelForMime } from "@/lib/ingest";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getGuestBlob } from "@/lib/guest-blobs";
import { noteJitterDegrees, noteVariant } from "@/lib/canvas-viewport";
import { cn } from "@/lib/utils";
import type { NoteColor } from "@/lib/constants";
import { CardMedia } from "./CardMedia";
import { CardExportActions } from "./CardExportActions";
import { ResizeHandle } from "./ResizeHandle";
import { Skin } from "@/themes/appearance";
import { itemType } from "@/themes/items";
import { useTheme } from "@/lib/theme";
import { Wave } from "./Wave";

const PdfPage = lazy(() => import("./PdfPage"));

interface CanvasCardProps {
  note: NoteData;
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
  isDragging,
  isSelected,
  onTrash,
  onBringToFront,
  onResize,
  onFetchLink,
  kind,
  isGuest,
}: CanvasCardProps & { kind: Exclude<ReturnType<typeof noteKind>, "note"> }) {
  const jitter = noteJitterDegrees(note._id);
  const item = itemType(note);
  const clickGuard = useRef(false);
  useEffect(() => {
    if (isDragging) clickGuard.current = true;
    else if (clickGuard.current) {
      const timer = setTimeout(() => {
        clickGuard.current = false;
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isDragging]);

  const handleClick = useCallback(
    (event: React.MouseEvent) => {
      if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
      if (clickGuard.current || event.shiftKey || event.metaKey || event.ctrlKey) return;
      onBringToFront(note._id);
    },
    [note._id, onBringToFront],
  );
  const toggleSelection = useUIStore((state) => state.toggleNoteSelection);

  return (
    <div
      className="group relative h-full outline-none"
      data-item={item}
      data-color={note.color || "default"}
      data-variant={noteVariant(note._id)}
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          onTrash(note._id);
        } else if (event.key === " ") {
          event.preventDefault();
          toggleSelection(note._id);
        }
      }}
      role="group"
      aria-label={`${kind} card, ${note.title}${isSelected ? ", selected" : ""}. Space selects, Delete removes.`}
    >
      <div
        className={cn(
          "canvas-card-face flex h-full flex-col overflow-hidden rounded-[var(--radius)] border-2 border-border bg-card shadow-[var(--shadow-sticky)]",
          isSelected && "sticky-note-selected",
        )}
        style={(() => {
          const style: CSSProperties = {};
          Object.assign(style, { "--note-jitter": `${jitter}deg` });
          return style;
        })()}
      >
        <Skin note={note} item={item}>
          {kind === "image" && <ImageBody note={note} />}
          {kind === "video" && <VideoBody note={note} />}
          {kind === "audio" && <AudioBody note={note} />}
          {kind === "link" && <LinkBody note={note} onFetchLink={onFetchLink} isGuest={isGuest} />}
          {kind === "document" && <DocumentBody note={note} />}
          {kind === "data" && <DataBody note={note} />}
        </Skin>
      </div>
      {/* Floating tool bar above the card. Its bottom padding bridges the gap so hover stays continuous. */}
      <div className="card-chrome card-toolbar absolute inset-x-0 bottom-full z-30 flex items-center justify-between gap-2 pb-1.5">
        <CardExportActions note={note} />
        <div className="flex gap-1" onPointerDown={(event) => event.stopPropagation()}>
          <button
            type="button"
            className={cn(
              "notebook-tool",
              isSelected ? "bg-primary text-primary-foreground" : "text-muted-foreground",
            )}
            onClick={(event) => {
              event.stopPropagation();
              toggleSelection(note._id);
            }}
            aria-label={isSelected ? "Deselect card" : "Select card"}
            aria-pressed={isSelected}
          >
            <IconCheck className="h-3.5 w-3.5" strokeWidth={isSelected ? 3 : 2} />
          </button>
          <button
            type="button"
            className="notebook-tool text-foreground hover:text-destructive"
            onClick={(event) => {
              event.stopPropagation();
              onTrash(note._id);
            }}
            aria-label="Remove card"
          >
            <IconTrash className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <ResizeHandle note={note} onResize={onResize} />
    </div>
  );
}

function KindStamp({ children }: { children: string }) {
  return (
    <span className="inline-flex self-start items-center rounded-md border-2 border-border bg-card px-2 py-0.5 font-[family-name:var(--font-body)] text-[10px] font-medium uppercase tracking-wide text-foreground">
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
            className="relative flex min-h-0 flex-1 cursor-zoom-in items-center justify-center bg-[var(--muted)]"
            onClick={(event) => {
              if (event.shiftKey || event.metaKey || event.ctrlKey) return;
              event.stopPropagation();
              setOpen(true);
            }}
            aria-label="Open image"
          >
            {src ? (
              <img
                src={src}
                alt={note.fileName ?? note.title}
                className="h-full w-full object-cover"
                draggable={false}
              />
            ) : (
              <p className="text-sm text-muted-foreground">loading picture…</p>
            )}
            {itemType(note) === "gif" && (
              <span className="pointer-events-none absolute left-2 top-2">
                <KindStamp>GIF</KindStamp>
              </span>
            )}
            <span className="card-chrome pointer-events-none absolute inset-x-0 bottom-0">
              <FileCaption note={note} />
            </span>
          </button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-w-3xl p-4">
              <DialogTitle className="mb-3 truncate pr-12">
                {note.fileName ?? note.title}
              </DialogTitle>
              <DialogDescription className="sr-only">Full-size image preview</DialogDescription>
              {src && (
                <img
                  src={src}
                  alt={note.fileName ?? note.title}
                  className="max-h-[80vh] w-full object-contain"
                />
              )}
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
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  return (
    <CardMedia noteId={note._id} storageId={note.storageId}>
      {(src) => (
        <div className="voice-preview">
          <button
            type="button"
            aria-label={playing ? "Pause audio" : "Play audio"}
            disabled={!src}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() =>
              playing
                ? audio.current?.pause()
                : void audio.current?.play().catch(() => setPlaying(false))
            }
          >
            {playing ? <IconPlayerPauseFilled /> : <IconPlayerPlayFilled />}
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate">{note.fileName ?? note.title}</p>
            {src && <Wave src={src} duration={duration} />}
          </div>
          {duration > 0 && (
            <small>
              {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, "0")}
            </small>
          )}
          {src && (
            <audio
              ref={audio}
              src={src}
              preload="metadata"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            />
          )}
        </div>
      )}
    </CardMedia>
  );
}

function ClickToLoadEmbed({ title, src, href }: { title: string; src: string; href: string }) {
  const { board } = useTheme();
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      <button
        type="button"
        className="video-poster"
        aria-label={`Play ${title}`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          setLoaded(true);
        }}
      >
        <board.Poster item="video" />
        <span>
          <IconPlayerPlayFilled />
        </span>
        <strong>{title}</strong>
      </button>
      <Dialog open={loaded} onOpenChange={setLoaded}>
        <DialogContent className="max-w-4xl p-4">
          <DialogTitle className="mb-3 truncate pr-12">{title}</DialogTitle>
          <DialogDescription className="sr-only">Video preview</DialogDescription>
          <iframe
            title={title}
            src={src}
            className="aspect-video w-full rounded-2xl border-0"
            allow="encrypted-media"
            allowFullScreen
            onPointerDown={(event) => event.stopPropagation()}
          />
          <a
            href={href}
            className="mt-3 inline-flex items-center gap-2"
            target="_blank"
            rel="noreferrer"
          >
            Open source <IconExternalLink size={16} />
          </a>
        </DialogContent>
      </Dialog>
    </>
  );
}

function LinkBody({
  note,
  onFetchLink,
}: {
  note: NoteData;
  onFetchLink?: (noteId: string, url: string) => void;
  isGuest?: boolean;
}) {
  const href = note.href ?? note.title;
  const { board } = useTheme();
  const item = itemType(note);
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
  const embed = ytSrc || vmSrc;
  if (embed) return <ClickToLoadEmbed title={title} src={embed} href={href} />;
  const handle = href.split("/")[3]?.replace(/^@/, "");
  return (
    <div className="link-preview">
      {item === "map" ? (
        <div className="map-art">
          <IconMapPinFilled />
        </div>
      ) : item === "post" ? (
        <span className="post-avatar">{(handle || host)[0]?.toUpperCase()}</span>
      ) : (
        <div className="cover-art">
          <board.Poster item={item} />
        </div>
      )}
      <div className="link-caption">
        <a href={href} target="_blank" rel="noreferrer" onPointerDown={(e) => e.stopPropagation()}>
          <strong>{title}</strong>
          <IconExternalLink size={16} />
        </a>
        {item === "post" && handle && <small>@{handle}</small>}
        <p>{note.unfurlDescription || host}</p>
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
  );
}

function DocumentBody({ note }: { note: NoteData }) {
  return (
    <CardMedia noteId={note._id} storageId={note.storageId}>
      {(src) => (
        <div className="file-preview">
          <DocumentPdfPreview note={note} src={src} />
          <p className="truncate font-[family-name:var(--font-display)] text-sm">
            {note.fileName ?? note.title}
          </p>
          <p className="text-xs text-muted-foreground">
            {labelForMime(note.mime ?? "")}
            {note.fileSize ? ` · ${formatBytes(note.fileSize)}` : ""}
          </p>
        </div>
      )}
    </CardMedia>
  );
}

function DocumentPdfPreview({ note, src }: { note: NoteData; src: string | null }) {
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setPreviewUrl(null);
    if (!src || note.mime?.split(";")[0]?.trim().toLowerCase() !== "application/pdf") return;
    // Local object URLs share Nook's origin. Check their actual type even for
    // cards saved before import validation. Convex URLs retain their own origin.
    if (!src.startsWith("blob:")) {
      setPreviewUrl(src);
      return;
    }
    void getGuestBlob(note._id)
      .then((blob) => {
        const isPdf = blob?.type.split(";")[0]?.trim().toLowerCase() === "application/pdf";
        if (!cancelled && isPdf) setPreviewUrl(src);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [note._id, note.mime, src]);

  return (
    <div className="file-page">
      {previewUrl ? (
        <button
          aria-label="preview"
          className="flex h-full w-full items-center justify-center gap-3"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            setOpen(true);
          }}
        >
          <Suspense fallback={<IconFile />}>
            <PdfPage src={previewUrl} />
          </Suspense>
        </button>
      ) : (
        <>
          <IconFile />
          {note.textPreview && <pre>{note.textPreview.slice(0, 180)}</pre>}
        </>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl p-2">
          <DialogTitle className="sr-only">{note.fileName ?? note.title}</DialogTitle>
          <DialogDescription className="sr-only">PDF document preview</DialogDescription>
          {previewUrl && (
            <iframe
              title={note.fileName ?? "PDF"}
              src={previewUrl}
              className="h-[70vh] w-full rounded-md border-0"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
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
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 px-3 pb-1 pt-3">
        <Badge variant="outline">{labelForMime(note.mime ?? "text/plain")}</Badge>
      </div>
      <Tabs defaultValue="preview" className="flex min-h-0 flex-1 flex-col px-3 pb-3">
        <TabsList className="h-9 self-start">
          <TabsTrigger value="preview">preview</TabsTrigger>
          <TabsTrigger value="raw">raw</TabsTrigger>
        </TabsList>
        <TabsContent value="preview" className="mt-2 min-h-0 flex-1">
          <ScrollArea className="h-full" data-wheel-scroll>
            <pre className="p-1 font-[family-name:var(--font-mono)] text-[11px] leading-relaxed text-foreground/80">
              {formatted.slice(0, 4000) || "// empty"}
            </pre>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="raw" className="mt-2 min-h-0 flex-1">
          <ScrollArea className="h-full">
            <pre className="p-1 font-[family-name:var(--font-mono)] text-[11px] leading-relaxed text-foreground/80">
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
        invert
          ? "border-white/15 bg-[var(--ink-950)] text-[var(--ink-200)]"
          : "bg-card text-muted-foreground",
      )}
    >
      {note.fileName ?? note.title}
      {note.fileSize ? ` · ${formatBytes(note.fileSize)}` : ""}
    </p>
  );
}
