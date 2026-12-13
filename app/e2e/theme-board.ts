import type { BoardPackNote } from "../src/lib/board-pack";

// Original local fixtures: a postcard, a two-colour GIF, a one-page PDF and a wave.
function wave() {
  const buffer = Buffer.alloc(8044);
  buffer.write("RIFF");
  buffer.writeUInt32LE(8036, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(8000, 24);
  buffer.writeUInt32LE(8000, 28);
  buffer.writeUInt16LE(1, 32);
  buffer.writeUInt16LE(8, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(8000, 40);
  for (let i = 44; i < buffer.length; i++)
    buffer[i] = 128 + Math.sin(i / 4) * (64 + Math.sin(i / 200) * 56);
  return buffer;
}

function pdf() {
  const art = "0.2 0.3 0.6 rg 0 0 200 280 re f 1 0.7 0.3 rg 30 85 140 120 re f";
  let data = "%PDF-1.4\n";
  const index = ["0000000000 65535 f "];
  for (const body of [
    "/Type /Catalog /Pages 2 0 R",
    "/Type /Pages /Kids [3 0 R] /Count 1",
    "/Type /Page /Parent 2 0 R /MediaBox [0 0 200 280] /Resources << >> /Contents 4 0 R",
    `/Length ${art.length} >>\nstream\n${art}\nendstream`,
  ]) {
    data += `${index.length} 0 obj\n<< ${body}${body.endsWith("endstream") ? "" : " >>"}\nendobj\n`;
    index.push(String(data.lastIndexOf(`${index.length} 0 obj`)).padStart(10, "0") + " 00000 n ");
  }
  return Buffer.from(
    `${data}xref\n0 5\n${index.join("\n")}\ntrailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${data.length}\n%%EOF`,
  );
}

function blob(mime: string, bytes: Buffer) {
  return { mime, dataUrl: `data:${mime};base64,${bytes.toString("base64")}` };
}

export function themeBoard(zoom = 1) {
  const notes: BoardPackNote[] = [];
  function add(
    id: string,
    title: string,
    x: number,
    y: number,
    width: number,
    height: number,
    fields: BoardPackNote["fields"] = {},
    description?: string,
    media?: BoardPackNote["blob"],
    color = "default",
  ) {
    notes.push({
      id,
      title,
      x,
      y,
      width,
      height,
      color,
      zIndex: notes.length + 1,
      createdAt: 1,
      fields,
      description,
      blob: media,
    });
  }
  add("video", "Last train to Peach Bay", 70, 123, 385, 232, {
    kind: "link",
    href: "https://youtu.be/Abcd1234xyz",
  });
  add(
    "checklist",
    "Pack for Tép",
    479,
    140,
    213,
    209,
    {},
    "<p>[x] Tiny shades</p><p>[ ] Floatie</p><p>[ ] Tuna treats</p>",
    undefined,
    "green",
  );
  add(
    "image",
    "Daybreak",
    728,
    112,
    265,
    260,
    { kind: "image" },
    undefined,
    blob(
      "image/svg+xml",
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" fill="#ff9984"/><circle cx="135" cy="96" r="61" fill="#ffeb8c"/><path fill="#3f619b" d="M0 98Q96 152 240 94V240H0"/><path fill="#664486" d="M0 125Q88 100 240 155V240H0"/><path fill="#25336a" d="M0 172Q135 207 240 134V240H0"/><path d="M33 44q13 -6 22 7q5 -15 19 -17M61 62q10 -4 16 5q2 -11 14 -13" fill="none" stroke="#453862" stroke-width="4"/></svg>`,
      ),
    ),
  );
  add("map", "Bãi Sữa Cove", 1042, 118, 289, 195, {
    kind: "link",
    href: "https://maps.google.com/?q=Bai+Sua",
  });
  add("short", "Tép ơi, đừng ăn cát nữa!", 47, 390, 230, 184, {}, undefined, undefined, "yellow");
  add("song", "Pool Noodle", 310, 397, 362, 142, {
    kind: "link",
    href: "https://open.spotify.com/track/123",
    unfurlDescription: "Miso Lune",
  });
  add("post", "Lia Pipi", 723, 391, 307, 186, {
    kind: "link",
    href: "https://x.com/peachbuoy/status/123",
    unfurlDescription: "my cat has a passport and i have a tote bag full of sand",
  });
  add(
    "rich",
    "Field notes",
    1077,
    353,
    274,
    250,
    {},
    "<p>Tép took one look at the sea and yelled. Then he slept through the whole boat ride.</p><p>Next time: bring the little blue blanket.</p>",
    undefined,
    "lavender",
  );
  add("link", "Tangerine ice", 101, 619, 267, 190, {
    kind: "link",
    href: "https://zestyspoon.example/ice",
  });
  add("color", "#FF9EBC", 397, 592, 154, 164);
  add(
    "voice",
    "Tép snoring",
    580,
    615,
    260,
    171,
    { kind: "audio", fileName: "Tép snoring.wav" },
    undefined,
    blob("audio/wav", wave()),
  );
  add(
    "file",
    "Ferry map.pdf",
    882,
    622,
    199,
    180,
    { kind: "document", fileSize: pdf().length },
    undefined,
    blob("application/pdf", pdf()),
  );
  add(
    "code",
    "moon.js",
    1119,
    656,
    250,
    159,
    {},
    "<pre><code>const tide = hour =&gt;\n  Math.sin(hour * 0.5);\ndrift(tide(2));</code></pre>",
  );
  add(
    "gif",
    "Sunset",
    962,
    262,
    143,
    114,
    { kind: "image" },
    undefined,
    blob(
      "image/gif",
      Buffer.from(
        "47494638396102000200800000ff7b55ffda692c0000000002000200000203440205003b",
        "hex",
      ),
    ),
  );
  return {
    format: "nook.board",
    version: 1,
    exportedAt: new Date(0).toISOString(),
    board: { name: "My corner" },
    viewport: { panX: 0, panY: 0, zoom },
    groups: [],
    notes,
  };
}
