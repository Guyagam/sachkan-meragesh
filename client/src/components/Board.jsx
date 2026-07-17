import React, { useEffect, useRef } from "react";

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
  return (
    <div className="board">
      <div className="cell">
        <div className="lbl">נקודות</div>
        <Ticker value={total} className="val" />
        {chips.filter((c) => c.cell === "total").map((c) => (
          <span key={c.id} className={`chip ${c.plus ? "plus" : ""}`}>{c.text}</span>
        ))}
      </div>
      <div className="cell">
        <div className="lbl">רצף</div>
        <div className="val">{streak}{streak >= 3 && <span className="fire">🔥</span>}</div>
      </div>
      <div className="cell pot-cell">
        <div className="lbl">שווי הסיבוב</div>
        <div className="gauge" style={{ "--p": potPct }}>
          <Ticker value={pot} className="val pot" dur={350} />
        </div>
        {chips.filter((c) => c.cell === "pot").map((c) => (
          <span key={c.id} className={`chip ${c.plus ? "plus" : ""}`}>{c.text}</span>
        ))}
      </div>
    </div>
  );
}
