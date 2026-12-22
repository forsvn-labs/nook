import type { BoardTheme, Item, SkinProps } from "../contract";
import "./style.css";
import "./notes.css";
import "./surfaces.css";

const invitation = "FEED ME";
const scrap =
  "M7 176L12 86Q21 5 106 8Q184 12 190 91L194 176L184 171L175 184L157 174L145 187L128 177L110 191L93 178L76 190L59 175L42 186L28 176L17 184Z";

function Mark() {
  return (
    <span aria-hidden className="zine-mark">
      <svg viewBox="0 0 200 200" className="zine-buddy">
        <path d={scrap} fill="#ff559c" transform="translate(2 8)" />
        <path d={scrap} fill="#151516" />
        <g fill="#fffef6">
          <ellipse cx="80" cy="81" rx="24" ry="34" transform="rotate(12 80 81)" />
          <ellipse cx="132" cy="84" rx="24" ry="34" transform="rotate(-7 132 84)" />
        </g>
        <ellipse cx="88" cy="89" rx="11" ry="17" />
        <ellipse cx="140" cy="90" rx="11" ry="17" />
        <path
          d="M75 124Q108 160 148 122M66 128L82 118M141 117L156 126"
          fill="none"
          stroke="#fffef6"
          strokeLinecap="round"
          strokeWidth="6"
        />
      </svg>
      <span className="zine-aside">psst. got snacks?</span>
      <svg className="zine-rays" viewBox="0 0 96 98">
        <path
          d="M14 18L61 40M6 54L49 57M23 92L56 73"
          stroke="#193ecb"
          strokeWidth="7"
          strokeLinecap="round"
        />
      </svg>
      {/* The shared heading supplies the accessible name for the cut letters. */}
      <span className="zine-letters">
        {Array.from(invitation, (letter, i) => (
          <span key={i}>{letter}</span>
        ))}
      </span>
    </span>
  );
}

function Poster({ item }: { item: Item }) {
  const art = item === "link" ? "shell" : item === "song" ? "star" : "gull";
  return <span aria-hidden className={`item-art zine-${art}`} />;
}

/** Marks how much a note says, so short words can shout and long ones still fit. */
function Note({ note, children }: SkinProps) {
  const size = note.title.length + (note.description ? 12 : 0);
  const fit = size <= 16 ? 1 : size <= 32 ? 2 : size <= 60 ? 3 : 4;
  return (
    <div className="zine-note" data-fit={fit}>
      {children}
    </div>
  );
}

// A rising peel, a fast tape rip and several short folds, only after sound opt-in.
const paper: BoardTheme["sound"] = (cue, audio) => {
  const duration = { pickup: 0.09, land: 0.18, delete: 0.16 }[cue];
  const noise = audio.createBuffer(1, Math.floor(audio.sampleRate * duration), audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / samples.length;
    const volume = cue === "delete" ? Math.abs(Math.sin(t * 15)) : cue === "land" ? 1 - t : t;
    samples[i] = (Math.random() - 0.5) * 0.16 * volume * Math.sin(Math.PI * t);
  }
  const source = audio.createBufferSource();
  source.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = { pickup: 1600, land: 3400, delete: 900 }[cue];
  source.connect(filter).connect(audio.destination);
  source.start();
};

export default {
  id: "scrapbook-zine",
  name: "Scrapbook Zine",
  mode: "light",
  tokens: {
    canvas: "#f3f0e6",
    panel: "#fffef6",
    muted: "#e7e2d5",
    ink: "#151516",
    secondary: "#2d2927",
    action: "#151516",
    actionInk: "#fffef6",
    error: "#9b164c",
    errorInk: "#fffef6",
    border: "#151516",
    focus: "#193ecb",
    notes: {
      default: "#fffef6",
      yellow: "#ffe435",
      pink: "#ff559c",
      blue: "#8fbefe",
      green: "#c8e774",
      lavender: "#cdbaff",
      peach: "#ffab79",
      mint: "#84e6c5",
    },
    fonts: { display: "Anton", body: "Be Vietnam Pro", mono: "Source Code Pro" },
    radius: "0px",
    shadow: "1px 3px 4px #17100129, 0 1px 1px #1710011f",
  },
  Mark,
  Poster,
  skins: { rich: Note, short: Note, checklist: Note },
  empty: {
    title: invitation,
    detail: "Drop a photo, a link or a weird little thought anywhere.",
    action: "paste",
  },
  drop: "Tear. Stick. Yours.",
  motion: { landing: "fade", landMs: 180, lift: 6, wobbleMs: 140, deleteMs: 160 },
  sound: paper,
} satisfies BoardTheme;
