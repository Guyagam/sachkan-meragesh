import React, { useEffect, useRef } from "react";
import Icon from "./Icon.jsx";

function Ticker({ value, className, dur = 450 }) {
  const ref = useRef(null);
  const prev = useRef(value);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const from = prev.current, to = value; prev.current = value;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || from === to) { el.textContent = to; return; }
    const t0 = performance.now();
    let raf;
    const f = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [value, dur]);
  return <div ref={ref} className={className}>{value}</div>;
}

export default function Board({ total, streak, pot, chips }) {
  const potPct = Math.max(0, Math.min(1, pot / 100));
  const lvl = pot > 60 ? "hi" : pot > 30 ? "mid" : "low";
  return (
    <div className="scoreboard">
      <div className="tile score">
        <div className="lbl">הניקוד שלך</div>
        <Ticker value={total} className="val" />
        {chips.filter((c) => c.cell === "total").map((c) => (
          <span key={c.id} className={`chip ${c.plus ? "plus" : ""}`}>{c.text}</span>
        ))}
      </div>
      <div className="tile">
        <div className="lbl">רצף ניצחונות</div>
        <div className="val">{streak}{streak >= 3 && <span className="fire"><Icon name="flame" size={18} /></span>}</div>
      </div>
      <div className="tile pot" data-lvl={lvl}>
        <div className="lbl">שווי הסיבוב</div>
        <Ticker value={pot} className="val" dur={350} />
        {chips.filter((c) => c.cell === "pot").map((c) => (
          <span key={c.id} className={`chip ${c.plus ? "plus" : ""}`}>{c.text}</span>
        ))}
      </div>
      <div className="potbar" data-lvl={lvl} style={{ "--p": potPct }} role="progressbar"
        aria-valuenow={pot} aria-valuemin={0} aria-valuemax={100} aria-label="שווי הסיבוב">
        <div className="fill" />
      </div>
    </div>
  );
}
