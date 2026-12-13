import { useEffect, useState } from "react";

export function Wave({ src, duration }: { src: string; duration: number }) {
  const [bars, setBars] = useState<number[]>([]);
  useEffect(() => {
    // Don't decode an entire long recording just to draw its envelope.
    if (!(duration > 0 && duration <= 120)) return;
    const controller = new AbortController();
    void fetch(src, { signal: controller.signal })
      .then(async (response) => {
        const bytes = await response.arrayBuffer();
        if (controller.signal.aborted) return;
        const decoder = new OfflineAudioContext(1, 1, 8000);
        const samples = (await decoder.decodeAudioData(bytes)).getChannelData(0);
        if (controller.signal.aborted) return;
        const stride = Math.ceil(samples.length / 36);
        setBars(
          Array.from({ length: 36 }, (_, i) => {
            let peak = 0;
            for (const s of samples.subarray(i * stride, (i + 1) * stride))
              peak = Math.max(peak, Math.abs(s));
            return Math.min(15, 1 + peak * 14);
          }),
        );
      })
      .catch(() => {
        /* Playback can work even if decoding is unavailable. */
      });
    return () => controller.abort();
  }, [src, duration]);
  return bars.length ? (
    <svg
      data-wave
      aria-hidden
      viewBox="0 0 144 34"
      preserveAspectRatio="none"
      className="h-8 w-full"
    >
      {bars.map((height, i) => (
        <path
          key={i}
          d={`M${2 + i * 4} ${17 - height}v${height * 2}`}
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      ))}
    </svg>
  ) : null;
}
