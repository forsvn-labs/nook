import type { BoardTheme, Item } from "../contract";
import { bubble } from "../sound";
import "./style.css";

function Mark() {
  return (
    <span aria-hidden className="nub">
      <i />
      <b />
      <u />
    </span>
  );
}

function Poster({ item }: { item: Item }) {
  return <i aria-hidden className="item-art toy-art" data-poster={item} />;
}

export default {
  id: "squishy-toy-box",
  name: "Squishy Toy Box",
  mode: "light",
  tokens: {
    canvas: "#edeafa",
    panel: "#fffdf6",
    muted: "#e5dcf5",
    ink: "#352347",
    secondary: "#513961",
    action: "#ff944b",
    actionInk: "#352347",
    error: "#952c52",
    errorInk: "#fffdf6",
    border: "#927aa8",
    focus: "#5539a4",
    notes: {
      default: "#fffdf6",
      yellow: "#ffe379",
      pink: "#ffaccc",
      blue: "#abe5ff",
      green: "#95e6b4",
      lavender: "#dacbff",
      peach: "#ffbe95",
      mint: "#a5f3de",
    },
    fonts: { display: "Baloo 2", body: "Nunito", mono: "Source Code Pro" },
    radius: "32px",
    shadow:
      "inset 2px 4px 5px #ffffffda, inset 0 1px 1px white, inset -3px -8px 11px var(--shade,#57398225), 0 3px 1px var(--edge,#bbaed3), 0 7px 6px #47255421, 2px 15px 24px -7px #4a2b734a",
  },
  Mark,
  Poster,
  empty: {
    title: "Feed me a file.",
    detail: "Drop a photo anywhere or paste a link. I’ll keep it right where it lands.",
    action: "file",
  },
  drop: "One squish, one bounce, then it stays.",
  motion: { landing: "bounce", landMs: 320, lift: 12, wobbleMs: 180, deleteMs: 160 },
  sound: bubble(420),
} satisfies BoardTheme;
