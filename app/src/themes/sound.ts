import type { Cue, BoardTheme } from "./contract";

let context: AudioContext | undefined;
export function enableSounds(enabled: boolean) {
  if (!enabled) {
    void context?.close();
    context = undefined;
    return false;
  }
  if (!window.AudioContext) return false;
  context ??= new AudioContext();
  void context.resume();
  return true;
}

export function soundsOn() {
  return !!context;
}

export function playCue(theme: BoardTheme, cue: Cue) {
  if (context?.state === "running") theme.sound?.(cue, context);
}

export function bubble(base: number): BoardTheme["sound"] {
  return (cue, audio) => {
    const tone = audio.createOscillator(),
      gain = audio.createGain();
    const t = audio.currentTime;
    const frequency = base * (cue === "pickup" ? 2 : cue === "land" ? 1 : 1.5);
    tone.frequency.setValueAtTime(frequency, t);
    tone.frequency.exponentialRampToValueAtTime(frequency * (cue === "delete" ? 2 : 0.5), t + 0.09);
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    tone.connect(gain).connect(audio.destination);
    tone.start(t);
    tone.stop(t + 0.11);
  };
}
