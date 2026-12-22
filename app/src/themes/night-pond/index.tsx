import type { BoardTheme, Item } from "../contract";
import { bubble } from "../sound";
import "./style.css";

function Mark() {
  return (
    <svg className="pond-frog" aria-hidden viewBox="0 0 100 93" fill="none" strokeLinecap="round">
      <path
        fill="#acffce"
        d="M6 51Q6 39 16 27C12 3 39-5 47 14H53C65-6 90 6 84 29C101 48 99 72 51 72Q6 72 6 51Z"
      />
      <g fill="#061923">
        <ellipse cx="31" cy="19" rx="4.8" ry="7" />
        <ellipse cx="69" cy="19" rx="4.8" ry="7" />
      </g>
      <path d="M40 39Q50 52 60 39" stroke="#061923" strokeWidth="5" />
      <path d="M18 41h7m50 0h7" stroke="#ff9999" strokeWidth="6" />
      <path d="M6 70Q50 88 94 70M31 87Q50 91 69 87" stroke="#acffce" strokeWidth="4" />
    </svg>
  );
}

function Background() {
  return (
    <div className="pond-water" aria-hidden>
      <div className="pond-dust" />
      <i className="pond-ring high" />
      <i className="pond-ring low" />
      {["left", "right", "bottom", "top"].map((side) => (
        <svg key={side} className={`pond-pad ${side}`} viewBox="0 0 130 94" fill="none">
          <path fill="#175356" d="M64 49L116 21C84-15 0 2 1 47C3 110 148 104 128 34Z" />
          <path
            d="M4 37Q20-1 89 8M64 49L30 26M64 49L51 77M64 49L109 66"
            stroke="#378981"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </div>
  );
}

function Poster({ item }: { item: Item }) {
  return <i aria-hidden className="item-art pond-art" data-poster={item} />;
}

export default {
  id: "night-pond",
  name: "Night Pond",
  mode: "dark",
  tokens: {
    canvas: "#061923",
    panel: "#103341",
    muted: "#194450",
    ink: "#f4fff5",
    secondary: "#c3e3df",
    action: "#acffce",
    actionInk: "#061923",
    error: "#ffaca9",
    errorInk: "#061923",
    border: "#4b8586",
    focus: "#ffe299",
    notes: {
      default: "#103341",
      yellow: "#504021",
      pink: "#573249",
      blue: "#183d61",
      green: "#174739",
      lavender: "#3b355c",
      peach: "#533438",
      mint: "#12464b",
    },
    fonts: { display: "Baloo 2", body: "Be Vietnam Pro", mono: "Source Code Pro" },
    radius: "25px",
    shadow: "0 8px 20px #00131a99, 0 0 34px -7px var(--glow,#74efd960), inset 0 1px 1px #ebfffe45",
  },
  Mark,
  Background,
  Poster,
  empty: {
    title: "Got a weird little thing?",
    detail: "Drop a file or paste a link anywhere. I’ll keep it here.",
    action: "paste",
  },
  drop: "Let go to make a ripple.",
  motion: { landing: "ripple", landMs: 380, lift: 8, wobbleMs: 240, deleteMs: 180 },
  sound: bubble(270),
} satisfies BoardTheme;
