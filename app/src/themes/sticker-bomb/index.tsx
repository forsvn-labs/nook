import type { CSSProperties } from "react";
import type { BoardTheme, Cue, Item, SkinProps } from "../contract";
import { bubble } from "../sound";
import { fit } from "./fit";
import "./style.css";
import "./notes.css";

function Mark() {
  return <span className="sticker-bud" aria-hidden />;
}

function Poster({ item }: { item: Item }) {
  const cover = item === "song" ? "record" : item === "link" ? "camera" : "film";
  return <i className={`item-art sticker-${cover}`} aria-hidden />;
}

function Lettering({ note, children }: SkinProps) {
  const style: CSSProperties = { display: "contents" };
  Object.assign(style, { "--fit": fit(note.title) });
  return <div style={style}>{children}</div>;
}

const pop = bubble(420);

// A soft, rising paper peel on pickup and a short, lower tap on contact.
function sound(cue: Cue, audio: AudioContext) {
  if (cue === "delete") return pop?.(cue, audio);
  const pickup = cue === "pickup";
  const duration = pickup ? 0.12 : 0.055;
  const noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = noise;
  const band = audio.createBiquadFilter();
  band.type = "bandpass";
  const start = audio.currentTime + (pickup ? 0 : 0.07);
  band.frequency.setValueAtTime(pickup ? 800 : 950, start);
  band.frequency.exponentialRampToValueAtTime(pickup ? 3500 : 160, start + duration);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(pickup ? 0.1 : 0.45, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  source.connect(band).connect(gain).connect(audio.destination);
  source.start(start);
}

export default {
  id: "sticker-bomb",
  name: "Sticker Bomb",
  mode: "light",
  tokens: {
    // Light backing for default ink. The lid layer has its own white lettering.
    canvas: "#a3aeff",
    panel: "#ffffff",
    muted: "#eeebfc",
    ink: "#161326",
    secondary: "#37314d",
    action: "#ddff38",
    actionInk: "#161326",
    error: "#ab1947",
    errorInk: "#ffffff",
    border: "#78728f",
    focus: "#2849db",
    notes: {
      default: "#ffffff",
      yellow: "#ffcc40",
      pink: "#ff93d6",
      blue: "#9ee8f9",
      green: "#a5e390",
      lavender: "#b4a1ff",
      peach: "#ffdaba",
      mint: "#90ffeb",
    },
    fonts: { display: "Be Vietnam Pro", body: "Be Vietnam Pro", mono: "Source Code Pro" },
    radius: "26px",
    shadow: "0 2px 2px #11134047, 1px 6px 12px #0c124e40",
  },
  Mark,
  Background: () => <span className="sticker-lid" aria-hidden />,
  Poster,
  skins: { short: Lettering },
  empty: {
    title: "This lid is suspiciously clean.",
    detail: "Drop a file, paste a link, or write something ridiculous.",
    action: "paste",
  },
  drop: "Slap! Release to squash the sticker flat. It springs back in place.",
  motion: { landing: "bounce", landMs: 180, lift: 12, wobbleMs: 150, deleteMs: 160 },
  sound,
} satisfies BoardTheme;
