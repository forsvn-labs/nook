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
  if (item === "song")
    return (
      <svg className="item-art" aria-hidden viewBox="0 0 100 100">
        <path fill="#7262a6" d="M0 0h100v100H0z" />
        <circle cx="46" cy="48" r="34" fill="#ffe79c" />
        <path d="M0 50Q32 35 60 58T100 52V100H0Z" fill="#213762" />
        <path d="M0 74Q24 90 59 72T100 82V100H0Z" fill="#59cbbb" />
        <path d="M10 20h5m60 4h8m-4-4v8M27 60h5" stroke="#fff5bd" strokeWidth="2" />
      </svg>
    );
  if (item === "link")
    return (
      <svg
        className="item-art"
        aria-hidden
        viewBox="0 0 260 120"
        preserveAspectRatio="xMidYMid slice"
      >
        <path fill="#734864" d="M0 0h260v120H0z" />
        <ellipse cx="132" cy="100" rx="101" ry="13" fill="#422f47" />
        <path d="M55 49Q57 107 130 107Q203 107 205 49Z" fill="#ff927e" />
        <ellipse cx="130" cy="49" rx="75" ry="24" fill="#ffe59a" />
        <path
          d="M84 47q14-22 27 0t31 0t34 0M80 56q14-22 27 0t31 0t34 0"
          fill="none"
          stroke="#eb934d"
          strokeWidth="4"
        />
        <path d="M154 46L204 2M166 48L223 6" stroke="#382d49" strokeWidth="6" />
        <circle cx="109" cy="44" r="17" fill="#fffcdf" />
        <circle cx="109" cy="44" r="9" fill="#fdae41" />
      </svg>
    );
  return (
    <svg
      className="item-art"
      aria-hidden
      viewBox="0 0 400 230"
      preserveAspectRatio="xMidYMid slice"
    >
      <path fill="#40417e" d="M0 0h400v230H0z" />
      <circle cx="247" cy="92" r="65" fill="#ffe299" />
      <path d="M0 90Q50 50 130 115T400 66V230H0" fill="#71578c" />
      <path d="M0 82Q150 194 400 102V230H0" fill="#162f50" />
      <path d="M0 155h400v75H0z" fill="#235369" />
      <path
        d="M197 165h88m-64 11h88m-103 14h46m-7 12h24"
        stroke="#f2ae9b"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M0 143h400M60 146v41m263-41v41" stroke="#081e38" strokeWidth="8" />
      <path d="M22 139v-26h270l33 26Z" fill="#ff947a" />
      <path d="M28 125h265" stroke="#ffedaf" strokeWidth="11" strokeDasharray="15 5" />
      <path
        d="M24 32h2m87 20h2m33-30h2m194 15h2m-295 29h2"
        stroke="#fffacf"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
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
  skins: {
    voice: ({ children }) => <div className="pond-voice">{children}</div>,
  },
  empty: {
    title: "Got a weird little thing?",
    detail: "Drop a file or paste a link anywhere. I’ll keep it here.",
    action: "paste",
  },
  drop: "Let go to make a ripple.",
  motion: { landing: "ripple", landMs: 380, lift: 8, wobbleMs: 240, deleteMs: 180 },
  sound: bubble(270),
} satisfies BoardTheme;
