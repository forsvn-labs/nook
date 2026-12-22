import type { BoardTheme, Item, SkinProps } from "../contract";
import { bubble } from "../sound";
import { noteVariant } from "@/lib/canvas-viewport";
import "./style.css";
import "./cards.css";

function Mark() {
  return <span aria-hidden className="desktop-folder" />;
}

function Background() {
  return <span aria-hidden className="desktop-meadow" />;
}

function Poster({ item }: { item: Item }) {
  return <i aria-hidden className="item-art desktop-poster" data-poster={item} />;
}

/** Text notes open in one of four small apps: notepad, sticky, terminal or reminder. */
const apps = ["Notepad", "", "memo.sh", "Reminder"];

function progress(body = "") {
  const checks = body.match(/data-checked=["'](?:true|false)["']|\[[ xX]\]/gi) ?? [];
  const done = checks.filter((check) => /true|x\]/i.test(check)).length;
  return { done, total: checks.length };
}

function Window({ item, note, children }: SkinProps) {
  const variant = noteVariant(note._id);
  const app = apps[variant];
  const titles: Partial<Record<Item, string>> = {
    image: note.fileName || note.title,
    video: note.unfurlTitle || note.fileName || note.title,
    voice: note.fileName || note.title,
    code: note.title,
    checklist: variant === 1 ? "" : note.title,
    link: "Bookmark",
    map: "Saved place",
    short: app,
    rich: app,
    song: "On repeat",
    post: "Post",
  };
  const { done, total } =
    item === "checklist" ? progress(note.description || note.title) : { done: 0, total: 0 };
  return (
    <>
      <span className="desktop-bar" aria-hidden>
        {titles[item]}
      </span>
      {variant === 3 && (item === "rich" || item === "short") && (
        <>
          <svg className="desktop-bell" viewBox="0 0 40 40" aria-hidden>
            <path d="M16 32a4.5 4.5 0 0 0 8 0" />
            <path d="M20 5.500v3M8 29.500c3-3 3.500-6 3.500-11a8.500 8.500 0 0 1 17 0c0 5 .5 8 3.500 11z" />
            <path d="M16.500 19v2M23.500 19v2M18 24q2 1.800 4 0" />
          </svg>
          <span className="desktop-foot" aria-hidden>
            <b>Open</b>
          </span>
        </>
      )}
      {total > 0 && (
        <span className="desktop-foot" aria-hidden>
          <i>
            <u style={{ width: `${(done / total) * 100}%` }} />
          </i>
          {done} of {total}
        </span>
      )}
      {children}
    </>
  );
}

const click = bubble(620);
const plop = bubble(225);

export default {
  id: "desktop-os",
  name: "Desktop OS",
  mode: "light",
  tokens: {
    canvas: "#94d6ff",
    panel: "#fffdf9",
    muted: "#eeeaf9",
    ink: "#282544",
    secondary: "#40395e",
    action: "#ffda50",
    actionInk: "#282544",
    error: "#96204b",
    errorInk: "#fffdf9",
    border: "#282544",
    focus: "#5027b5",
    notes: {
      default: "#fffdf9",
      yellow: "#fff4ad",
      pink: "#ffacce",
      blue: "#94d6ff",
      green: "#a6ecbd",
      lavender: "#cab9ff",
      peach: "#ffc59d",
      mint: "#b2f4df",
    },
    fonts: { display: "Nunito", body: "Nunito", mono: "JetBrains Mono" },
    radius: "17px",
    shadow: "0 3px 0 #282544, 0 9px 14px #37346924",
  },
  Mark,
  Background,
  Poster,
  skins: {
    video: Window,
    image: Window,
    song: Window,
    link: Window,
    map: Window,
    post: Window,
    voice: Window,
    checklist: Window,
    short: Window,
    rich: Window,
    code: Window,
  },
  empty: {
    title: "Feed me a file.",
    detail:
      "Drop a photo, paste a link, or type a stray thought. I’ll keep it right where you put it.",
    action: "file",
  },
  drop: "It’ll stay where it lands.",
  motion: { landing: "bounce", landMs: 260, lift: 8, wobbleMs: 180, deleteMs: 160 },
  sound(cue, audio) {
    if (cue === "land") return plop?.(cue, audio);
    if (cue === "pickup") return click?.(cue, audio);

    // A short burst of filtered noise for the paper rustle.
    const noise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.16), audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = noise;
    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2400;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + noise.duration);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  },
} satisfies BoardTheme;
