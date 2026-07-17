import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";

export default function GuessDock({ era, disabled, onGuess, onNext, showNext, shakeKey }) {
  const [text, setText] = useState("");
  const [sugs, setSugs] = useState([]);
  const [active, setActive] = useState(-1);
  const boxRef = useRef(null);
  const timer = useRef(null);

  const exact = sugs.find((s) => s.h === text.trim() || s.e.toLowerCase() === text.trim().toLowerCase());

  useEffect(() => {
    clearTimeout(timer.current);
    const q = text.trim();
    if (disabled || q.length < 2) { setSugs([]); return; }
    timer.current = setTimeout(() => {
      api.suggest(q, era).then(setSugs).catch(() => {});
    }, 140);
    return () => clearTimeout(timer.current);
  }, [text, era, disabled]);

  useEffect(() => { if (disabled) { setText(""); setSugs([]); } }, [disabled]);

  useEffect(() => {
    const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setSugs([]); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const pick = (s) => { setText(s.h); setSugs([]); setActive(-1); };
  const submit = () => {
    const name = exact ? exact.h : null;
    if (!name) return;
    onGuess(name); setText(""); setSugs([]);
  };
  const onKey = (e) => {
    if (e.key === "ArrowDown") { setActive((a) => Math.min(a + 1, sugs.length - 1)); e.preventDefault(); }
    else if (e.key === "ArrowUp") { setActive((a) => Math.max(a - 1, 0)); e.preventDefault(); }
    else if (e.key === "Enter") {
      if (active >= 0 && sugs[active]) pick(sugs[active]);
      else submit();
      e.preventDefault();
    } else if (e.key === "Escape") setSugs([]);
  };

  return (
    <div className="dock">
      {!showNext && (
        <div className={`guess shake-${shakeKey}`} ref={boxRef}>
          <div className="guess-row">
            <input value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
              type="text" autoComplete="off" placeholder="הקלד שם שחקן… (עברית או אנגלית)" aria-label="ניחוש שם השחקן" />
            <button className="btn-go" disabled={!exact || disabled} onClick={submit}>נחש</button>
          </div>
          {sugs.length > 0 && (
            <div className="suggest open">
              {sugs.map((s, i) => (
                <div key={s.e} className={i === active ? "active" : ""} onClick={() => pick(s)}>
                  <span>{s.h}</span><small>{s.e}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {showNext && <button className="btn-next" onClick={onNext}>🎴 קלף הבא</button>}
    </div>
  );
}
