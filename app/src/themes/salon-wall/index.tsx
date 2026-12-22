import type { BoardTheme, Item, SkinProps } from "../contract";
import "./style.css";
import "./notes.css";

function Mark() {
  return <span aria-hidden className="salon-cat" />;
}

function Poster({ item }: { item: Item }) {
  return <i aria-hidden className={`item-art salon-${item}`} />;
}

function Exhibit({ note, item, children }: SkinProps) {
  return (
    <>
      {item === "video" && <span aria-hidden className="salon-lamp" />}
      {children}
      <span aria-hidden className="salon-label">
        {note.title || note.fileName}
      </span>
    </>
  );
}

export default {
  id: "salon-wall",
  name: "Salon Wall",
  mode: "dark",
  tokens: {
    canvas: "#123c31",
    panel: "#16372f",
    muted: "#284f40",
    ink: "#fff1d5",
    secondary: "#ebd8b7",
    action: "#f4cb82",
    actionInk: "#211e19",
    error: "#ffb4a4",
    errorInk: "#40101a",
    border: "#b69557",
    focus: "#ffda95",
    notes: {
      default: "#123c31",
      yellow: "#5d461b",
      pink: "#772736",
      blue: "#21445e",
      green: "#354e2b",
      lavender: "#4c3758",
      peach: "#703627",
      mint: "#17504d",
    },
    fonts: { display: "EB Garamond", body: "Be Vietnam Pro", mono: "Source Code Pro" },
    radius: "4px",
    shadow: "0 3px 3px #120a05c4, 1px 9px 9px #0005, 5px 23px 25px #020e0c63",
  },
  Mark,
  Poster,
  skins: { image: Exhibit, video: Exhibit },
  empty: {
    title: "Even a grocery list deserves a frame.",
    detail: "Drop a file anywhere, or paste a link or note.",
    action: "file",
  },
  drop: "One gentle swing, then it settles.",
  motion: { landing: "fade", landMs: 160, lift: 10, wobbleMs: 480, deleteMs: 180 },
  sound(cue, audio) {
    const now = audio.currentTime;
    if (cue === "land") {
      // A wooden tap, then the small brass hook catching the frame.
      for (const [frequency, delay, volume] of [
        [310, 0, 0.06],
        [2380, 0.16, 0.013],
      ] as const) {
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(volume, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.1);
        tone.connect(gain).connect(audio.destination);
        tone.start(now + delay);
        tone.stop(now + delay + 0.1);
      }
      return;
    }
    // A short rustle of linen or paper.
    const duration = cue === "pickup" ? 0.12 : 0.18;
    const source = audio.createBufferSource();
    source.buffer = audio.createBuffer(1, audio.sampleRate * duration, audio.sampleRate);
    const samples = source.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = (Math.random() - 0.5) * 0.035 * Math.sin((Math.PI * i) / samples.length);
    }
    source.connect(audio.destination);
    source.start();
  },
} satisfies BoardTheme;
