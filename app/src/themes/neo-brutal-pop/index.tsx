import type { BoardTheme, Item, SkinProps } from "../contract";
import "./style.css";
import "./cards.css";

function Mark() {
  return <span className="pop-mark" aria-hidden />;
}

function Poster({ item }: { item: Item }) {
  return <i className="item-art pop-poster" data-cover={item} aria-hidden />;
}

/** The checklist masthead shows how many boxes are ticked. */
function Checklist({ note, children }: SkinProps) {
  const checks =
    (note.description || note.title).match(/data-checked=["'](?:true|false)["']|\[[ xX]\]/gi) ?? [];
  const done = checks.filter((check) => /true|x\]/i.test(check)).length;
  return (
    <>
      <span className="pop-count" aria-hidden>
        {done}/{checks.length}
      </span>
      {children}
    </>
  );
}

const ink = "#111115";
const paper = "#fffdf6";
const lime = "#c2ff35";

export default {
  id: "neo-brutal-pop",
  name: "Neo-Brutal Pop",
  mode: "light",
  tokens: {
    canvas: paper,
    panel: paper,
    muted: "#eae0c6",
    ink,
    secondary: ink,
    action: lime,
    actionInk: ink,
    error: "#a82316",
    errorInk: paper,
    border: ink,
    focus: "#2447f5",
    notes: {
      default: paper,
      yellow: "#ffe267",
      pink: "#ffafd6",
      blue: "#9ce8ff",
      green: lime,
      lavender: "#c7afff",
      peach: "#ff553c",
      mint: "#71efd1",
    },
    fonts: { display: "Be Vietnam Pro", body: "Be Vietnam Pro", mono: "Source Code Pro" },
    radius: "12px",
    shadow: `7px 7px 0 ${ink}`,
  },
  Mark,
  Poster,
  skins: { checklist: Checklist },
  empty: {
    title: "This mess is yours.",
    detail: "Drop a file or paste a link anywhere.",
    action: "paste",
  },
  drop: "Let go to stamp it down.",
  motion: { landing: "fade", landMs: 140, lift: 8, wobbleMs: 100, deleteMs: 120 },
  sound(cue, audio) {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    // A short paper flick, a low thump and a rising pop.
    const [start, end, duration] = {
      pickup: [1200, 280, 0.04],
      land: [165, 52, 0.13],
      delete: [320, 660, 0.08],
    }[cue];
    tone.type = cue === "pickup" ? "triangle" : "sine";
    tone.frequency.setValueAtTime(start, now);
    tone.frequency.exponentialRampToValueAtTime(end, now + duration);
    gain.gain.setValueAtTime(cue === "land" ? 0.12 : 0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    tone.connect(gain).connect(audio.destination);
    tone.start(now);
    tone.stop(now + duration);
  },
} satisfies BoardTheme;
