import type { BoardTheme, Cue, Item, SkinProps } from "../contract";
import "./style.css";
import "./notes.css";
import "./surfaces.css";

function Mark() {
  return <span aria-hidden className="fridge-sun" />;
}

function Poster({ item }: { item: Item }) {
  return <i aria-hidden className="item-art fridge-poster" data-cover={item} />;
}

/** Marks how much a note says, so short words can be big and long ones still fit. */
function Note({ note, children }: SkinProps) {
  const size = note.title.length + (note.description ? 12 : 0);
  const fit = size <= 16 ? 1 : size <= 32 ? 2 : size <= 60 ? 3 : 4;
  return (
    <div className="fridge-note" data-fit={fit}>
      {children}
    </div>
  );
}

const snap = 90;
const swing = 220;

function sound(cue: Cue, audio: AudioContext) {
  function tap(from: number, to: number, duration: number, delay = 0, level = 0.05) {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + delay / 1000;
    tone.type = "triangle";
    tone.frequency.setValueAtTime(from, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(level, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    tone.connect(gain).connect(audio.destination);
    tone.start(start);
    tone.stop(start + duration);
  }

  if (cue === "pickup") tap(340, 850, 0.085);
  if (cue === "delete") tap(980, 130, 0.16);
  if (cue === "land") {
    tap(1850, 320, 0.045, snap);
    tap(480, 150, 0.06, snap);
    tap(1450, 750, 0.025, snap + swing, 0.015);
  }
}

export default {
  id: "fridge-door",
  name: "Fridge Door",
  mode: "light",
  tokens: {
    canvas: "#c9efe6",
    panel: "#fffefb",
    muted: "#e9f0ff",
    ink: "#182d44",
    secondary: "#43546a",
    action: "#2255f1",
    actionInk: "#ffffff",
    error: "#a5191c",
    errorInk: "#ffffff",
    focus: "#173ebc",
    border: "#8299a5",
    notes: {
      default: "#fffef6",
      yellow: "#fff887",
      pink: "#ffc3d0",
      blue: "#c5e6ff",
      green: "#c6edb5",
      lavender: "#ebe1ff",
      peach: "#ffdbb8",
      mint: "#baf4df",
    },
    fonts: { display: "Patrick Hand", body: "Nunito", mono: "Source Code Pro" },
    radius: "14px",
    shadow: "0 1px 2px #03283238, 1px 4px 5px #153e4124, 4px 13px 16px -7px #103e4540",
  },
  Mark,
  Poster,
  skins: {
    rich: Note,
    short: Note,
    checklist: Note,
    image: ({ note, children }) => (
      <>
        {children}
        <span aria-hidden className="fridge-caption">
          {note.title}
        </span>
      </>
    ),
  },
  empty: {
    title: "Feed me!",
    detail: "Drop a photo, paste a link, or write a note.",
    action: "paste",
  },
  drop: "Let go to stick it here.",
  motion: { landing: "fade", landMs: snap + swing, lift: 12, wobbleMs: swing, deleteMs: 160 },
  sound,
} satisfies BoardTheme;
