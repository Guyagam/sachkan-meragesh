// Stadium sound kit, synthesized with WebAudio — no audio files to load.
// whistle · kick · ooh (crowd groan on a miss) · goal (crowd roar) · groan · flip · click · final
import { useCallback, useRef, useState } from "react";

export function useSound() {
  const ref = useRef(null);
  const [muted, setMuted] = useState(() => localStorage.getItem("sm_muted") === "1");

  // one context, one master bus with a compressor so layered sounds never clip
  const bus = () => {
    if (ref.current) {
      if (ref.current.c.state === "suspended") ref.current.c.resume();
      return ref.current;
    }
    const c = new (window.AudioContext || window.webkitAudioContext)();
    const comp = c.createDynamicsCompressor();
    const out = c.createGain(); out.gain.value = 0.9;
    comp.connect(out).connect(c.destination);
    // 2s of white noise, reused for crowd, breath and impacts
    const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ref.current = { c, dest: comp, noise };
    return ref.current;
  };

  const env = (g, t, peak, atk, dur) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  };

  const tone = (freq, at, dur, type = "triangle", peak = 0.12) => {
    const { c, dest } = bus(); const t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    env(g, t, peak, 0.012, dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
  };

  // filtered noise: crowd = band-passed, breath = high-passed
  const hiss = (at, dur, { type = "bandpass", f0 = 800, f1 = f0, q = 1, peak = 0.2, atk = 0.05 } = {}) => {
    const { c, dest, noise } = bus(); const t = c.currentTime + at;
    const s = c.createBufferSource(); s.buffer = noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); env(g, t, peak, atk, dur);
    s.connect(f).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  };

  // referee whistle: a ~3kHz tone trilled by a fast LFO (the "pea"), plus breath
  const whistle = (at, dur, peak = 0.09) => {
    const { c, dest } = bus(); const t = c.currentTime + at;
    const o = c.createOscillator(), lfo = c.createOscillator(), depth = c.createGain(), g = c.createGain();
    o.type = "sine"; o.frequency.value = 2950;
    lfo.type = "sine"; lfo.frequency.value = 34; depth.gain.value = 170;
    lfo.connect(depth).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.02);
    g.gain.setValueAtTime(peak, t + dur - 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    hiss(at, dur, { type: "bandpass", f0: 3200, q: 2, peak: peak * 0.35, atk: 0.02 });
  };

  // boot on ball: a pitch-dropping thump with a leathery click on top
  const kick = (at = 0) => {
    const { c, dest } = bus(); const t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    env(g, t, 0.5, 0.004, 0.2);
    o.connect(g).connect(dest); o.start(t); o.stop(t + 0.25);
    hiss(at, 0.04, { type: "highpass", f0: 2500, peak: 0.18, atk: 0.002 });
  };

  const play = useCallback((name) => {
    if (muted) return;
    try {
      switch (name) {
        case "whistle": whistle(0, 0.32); break;
        case "kick": kick(); break;
        case "ooh": // crowd "ooooh": formant sliding down
          hiss(0, 0.9, { f0: 700, f1: 380, q: 3.5, peak: 0.28, atk: 0.12 });
          hiss(0, 0.9, { f0: 1100, f1: 650, q: 4, peak: 0.12, atk: 0.12 });
          break;
        case "goal": // crowd erupts, then a bright little fanfare on top
          hiss(0, 2.2, { f0: 600, f1: 1200, q: 0.7, peak: 0.35, atk: 0.18 });
          hiss(0.05, 2.0, { f0: 2400, f1: 2000, q: 1.2, peak: 0.12, atk: 0.2 });
          [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.05 + i * 0.08, 0.32, "triangle", 0.09));
          break;
        case "groan": // deflated crowd
          hiss(0, 1.3, { f0: 500, f1: 220, q: 2.5, peak: 0.22, atk: 0.2 });
          tone(330, 0.1, 0.3, "sine", 0.06); tone(247, 0.32, 0.5, "sine", 0.06);
          break;
        case "flip": hiss(0, 0.12, { type: "highpass", f0: 1800, f1: 4000, peak: 0.1, atk: 0.01 }); break;
        case "click": tone(1200, 0, 0.04, "square", 0.03); break;
        case "final": // full time: short, short, long
          whistle(0, 0.28); whistle(0.42, 0.28); whistle(0.84, 0.95);
          hiss(0.9, 2.4, { f0: 700, f1: 900, q: 0.8, peak: 0.22, atk: 0.5 });
          break;
        default: break;
      }
    } catch (_) {}
  }, [muted]); // eslint-disable-line

  const toggle = () => setMuted((m) => { localStorage.setItem("sm_muted", m ? "0" : "1"); return !m; });
  return { play, muted, toggle };
}
