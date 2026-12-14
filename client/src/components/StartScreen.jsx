import React from "react";
import Icon from "./Icon.jsx";

const ERA_META = {
  "90s": { title: "שנות ה-90", sub: "באג'ו, סטויצ'קוב, רומאריו", cls: "era-90s", num: "90" },
  "00s": { title: "שנות ה-2000", sub: "זידאן, רונאלדיניו, אנרי", cls: "era-00s", num: "00" },
  "10s": { title: "2010 → היום", sub: "אמבפה, האלנד, בלינגהאם", cls: "era-10s", num: "10" },
  all:   { title: "כל התקופות", sub: "כל האגדות בחפיסה אחת", cls: "era-all", num: "∞" },
};
const TITLE = "שחקן מרגש";
const fine = () => matchMedia("(hover:hover) and (pointer:fine)").matches
  && !matchMedia("(prefers-reduced-motion: reduce)").matches;

// pointer-driven tilt + glare on the era decks (desktop only)
const tilt = (e) => {
  if (!fine()) return;
  const el = e.currentTarget, r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  el.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
  el.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
  el.style.setProperty("--mx", `${x * 100}%`);
  el.style.setProperty("--my", `${y * 100}%`);
};
const untilt = (e) => {
  const s = e.currentTarget.style;
  s.removeProperty("--rx"); s.removeProperty("--ry");
};

export default function StartScreen({ eras, onPick, onBoard, sound }) {
  const best = Number(localStorage.getItem("sm_best_total")) || 0;
  const bestStreak = Number(localStorage.getItem("sm_best_streak")) || 0;
  return (
    <div className="start wrap">
      <button className="sound-toggle" onClick={sound.toggle} aria-label={sound.muted ? "הפעל צליל" : "השתק"}>
        <Icon name={sound.muted ? "mute" : "sound"} />
      </button>
      <div className="hero">
        <div className="fan" aria-hidden="true"><i /><i /><i /></div>
        <h1 className="hero-title" aria-label={TITLE}>
          {[...TITLE].map((ch, i) => (
            <span key={i} aria-hidden="true" style={{ animationDelay: `${0.25 + i * 0.045}s` }}>
              {ch === " " ? " " : ch}
            </span>
          ))}
        </h1>
        <p className="hero-sub">נחשו את אגדת הכדורגל לפי רמזים, מ-1990 ועד היום</p>
      </div>
      <button className="daily-btn" onClick={() => onPick("all", "daily")}>
        <b>האתגר היומי</b><span>5 קלפים, אותם שחקנים לכולם. פעם ביום.</span>
      </button>
      <h2 className="pick-title">איזו תקופה משחקים?</h2>
      <div className="era-grid">
        {["90s", "00s", "10s", "all"].map((key, i) => {
          const meta = ERA_META[key];
          const info = eras.find((e) => e.key === key);
          return (
            <button key={key} className={`era-card ${meta.cls}`} style={{ animationDelay: `${0.7 + i * 0.06}s` }}
              onPointerMove={tilt} onPointerLeave={untilt} onClick={() => onPick(key)}>
              <span className="era-num" aria-hidden="true">{meta.num}</span>
              <span className="era-title">{meta.title}</span>
              <span className="era-sub">{meta.sub}</span>
              <span className="era-count">{info ? `${info.count} שחקנים` : "…"}</span>
              <span className="glare" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <button className="lb-btn" onClick={onBoard}><Icon name="trophy" size={18} />טבלת האלופים</button>
      {best > 0 && (
        <p className="best-line">
          <Icon name="trophy" size={16} />
          שיא אישי: {best} נקודות{bestStreak > 1 ? `, רצף של ${bestStreak}` : ""}
        </p>
      )}
      <p className="start-note">הרמז הראשון בחינם. כל רמז נוסף וכל טעות מורידים מהשווי.</p>
    </div>
  );
}
