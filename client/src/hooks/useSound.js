// Tiny WebAudio synth - no audio files needed
import { useCallback, useRef, useState } from "react";

export function useSound() {
  const ctxRef = useRef(null);
  const [muted, setMuted] = useState(() => localStorage.getItem("sm_muted") === "1");

  const ctx = () => (ctxRef.current ||= new (window.AudioContext || window.webkitAudioContext)());

  const tone = useCallback((freq, t0, dur, type = "triangle", gain = 0.13) => {
    const c = ctx();
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, c.currentTime + t0);
    g.gain.linearRampToValueAtTime(gain, c.currentTime + t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.05);
  }, []);

  const play = useCallback((name) => {
    if (muted) return;
    try {
      if (name === "hint") { tone(660, 0, 0.09, "square", 0.06); tone(880, 0.07, 0.1, "square", 0.05); }
      if (name === "wrong") { tone(180, 0, 0.22, "sawtooth", 0.1); tone(140, 0.1, 0.28, "sawtooth", 0.1); }
      if (name === "win") { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.35, "triangle", 0.12)); tone(1319, 0.4, 0.5, "sine", 0.09); }
      if (name === "flip") { tone(300, 0, 0.12, "sine", 0.05); tone(520, 0.08, 0.15, "sine", 0.05); }
      if (name === "click") tone(950, 0, 0.05, "square", 0.04);
      if (name === "lose") { tone(330, 0, 0.3, "sine", 0.08); tone(247, 0.22, 0.5, "sine", 0.08); }
    } catch (_) {}
  }, [muted, tone]);

  const toggle = () => setMuted((m) => { localStorage.setItem("sm_muted", m ? "0" : "1"); return !m; });
  return { play, muted, toggle };
}
