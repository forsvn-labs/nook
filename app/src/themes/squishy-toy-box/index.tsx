import type { BoardTheme, Item } from "../contract";
import { bubble } from "../sound";
import "./style.css";

function Mark() {
  return <span aria-hidden className="nub"><i/><b/><u/></span>;
}

function Poster({ item }: { item: Item }) {
  return <svg className="item-art" aria-hidden viewBox="0 0 400 230" preserveAspectRatio="xMidYMid slice">
    <path fill="#88dffc" d="M0 0h400v230H0z"/>
    <path fill="#fffdf1" d="M0 57Q11 39 29 43C32 12 80 14 82 46Q107 39 110 59Q111 66 0 65M330 48Q333 30 350 35C354 8 387 8 391 30L400 29V50Z"/>
    <path d="M0 75q62-22 121 13H0M400 65q-47-21-109 23H400" fill="#54bfaa"/>
    <path fill="#37cfda" d="M0 88h400v142H0z"/>
    <path stroke="#cffff9" strokeWidth="5" strokeLinecap="round" d="M24 102h42m264-3h39M12 187q17 6 33 0m293-12q18 6 32 0M78 207h51m153 5h26M24 130h12m324 9h20"/>
    <ellipse fill="#146a965e" cx="200" cy="174" rx="127" ry="32"/>
    <ellipse fill="#ff7097" stroke="#ec537f" strokeWidth="5" cx="200" cy="154" rx="112" ry="40"/>
    <path fill="#ffae40" d="M116 128Q107 96 127 72L122 30Q124 15 165 48Q201 36 237 48Q280 14 280 32L274 75Q307 132 256 146Q200 164 140 146Z"/>
    <path d="M160 86v9m79-9v9M190 103q10 16 20 0" stroke="#352347" strokeWidth="9" strokeLinecap="round" fill="none"/>
    <path d="M136 147h19M245 147h19" stroke="#ffe2a6" strokeWidth="28" strokeLinecap="round"/>
    {item === "song" && <path d="M268 23v40l37-10V15l-37 8M268 63a14 11 0 1 1-1 0M305 53a14 11 0 1 1-1 0" fill="#352347"/>}
  </svg>;
}

export default {
  id: "squishy-toy-box", name: "Squishy Toy Box", mode: "light",
  tokens: {
    canvas: "#edeafa", panel: "#fffdf6", muted: "#e5dcf5", ink: "#352347", secondary: "#513961",
    action: "#ff944b", actionInk: "#352347", error: "#952c52", errorInk: "#fffdf6",
    border: "#927aa8", focus: "#5539a4",
    notes: { default: "#fffdf6", yellow: "#ffe379", pink: "#ffaccc", blue: "#abe5ff", green: "#95e6b4", lavender: "#dacbff", peach: "#ffbe95", mint: "#a5f3de" },
    fonts: { display: "Baloo 2", body: "Nunito", mono: "Source Code Pro" },
    radius: "32px",
    shadow: "inset 2px 4px 5px #ffffffda, inset 0 1px 1px white, inset -3px -8px 11px var(--shade,#57398225), 0 3px 1px var(--edge,#bbaed3), 0 7px 6px #47255421, 2px 15px 24px -7px #4a2b734a",
  },
  Mark, Poster,
  empty: { title: "Feed me a file.", detail: "Drop a photo anywhere or paste a link. I’ll keep it right where it lands.", action: "file" },
  drop: "One squish, one bounce, then it stays.",
  motion: { landing: "bounce", landMs: 320, lift: 12, wobbleMs: 180, deleteMs: 160 },
  sound: bubble(420),
} satisfies BoardTheme;
