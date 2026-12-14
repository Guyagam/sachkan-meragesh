import React, { useEffect, useState } from "react";

// Opening sequence: the stadium is dark, the floodlights bang on one bank at a
// time, the logo lands, then the curtain lifts. Waits for the fonts so the logo
// never flashes in a fallback face. Tap anywhere to skip; plays once per session.
export default function Intro({ onDone }) {
  const [phase, setPhase] = useState(0); // 0 dark · 1 left bank · 2 both · 3 logo · 4 leaving
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { onDone(); return; }
    let timers = [];
    const fonts = document.fonts?.ready || Promise.resolve();
    const cap = new Promise((r) => setTimeout(r, 1200)); // never wait on fonts longer than this
    Promise.race([fonts, cap]).then(() => {
      timers = [
        setTimeout(() => setPhase(1), 150),
        setTimeout(() => setPhase(2), 450),
        setTimeout(() => setPhase(3), 750),
        setTimeout(() => setPhase(4), 1900),
        setTimeout(onDone, 2450),
      ];
    });
    return () => timers.forEach(clearTimeout);
  }, []); // eslint-disable-line

  return (
    <div className={`intro p${phase}`} onClick={onDone} role="presentation">
      <div className="intro-bank left" />
      <div className="intro-bank right" />
      <div className="intro-logo">
        <span className="intro-ball" aria-hidden="true" />
        <b>שחקן מרגש</b>
      </div>
      <span className="intro-skip">הקישו כדי לדלג</span>
    </div>
  );
}
