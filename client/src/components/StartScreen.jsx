import React from "react";

const ERA_META = {
  "90s": { title: "שנות ה-90", sub: "באג'ו, סטויצ'קוב, רומאריו", cls: "era-90s", emoji: "📼" },
  "00s": { title: "שנות ה-2000", sub: "זידאן, רונאלדיניו, אנרי", cls: "era-00s", emoji: "💿" },
  "10s": { title: "2010 → היום", sub: "אמבפה, האלנד, בלינגהאם", cls: "era-10s", emoji: "🛰️" },
  all:   { title: "כל התקופות", sub: "כל האגדות בחפיסה אחת", cls: "era-all", emoji: "🏆" },
};

export default function StartScreen({ eras, onPick, sound }) {
  const best = Number(localStorage.getItem("sm_best_total")) || 0;
  const bestStreak = Number(localStorage.getItem("sm_best_streak")) || 0;
  return (
    <div className="start wrap">
      <button className="sound-toggle" onClick={sound.toggle} aria-label="צליל">
        {sound.muted ? "🔇" : "🔊"}
      </button>
      <div className="hero">
        <div className="hero-ball" aria-hidden="true">⚽</div>
        <h1 className="hero-title">שחקן מרגש</h1>
        <p className="hero-sub">משחק ניחוש אגדות הכדורגל · 1990 עד היום</p>
      </div>
      <h2 className="pick-title">בחרו חפיסה</h2>
      <div className="era-grid">
        {["90s", "00s", "10s", "all"].map((key, i) => {
          const meta = ERA_META[key];
          const info = eras.find((e) => e.key === key);
          return (
            <button key={key} className={`era-card ${meta.cls}`} style={{ animationDelay: `${0.15 + i * 0.1}s` }}
              onClick={() => onPick(key)}>
              <span className="era-emoji">{meta.emoji}</span>
              <span className="era-title">{meta.title}</span>
              <span className="era-sub">{meta.sub}</span>
              <span className="era-count">{info ? `${info.count} שחקנים` : "…"}</span>
              <span className="era-cta">פתח חפיסה ←</span>
            </button>
          );
        })}
      </div>
      {best > 0 && (
        <p className="best-line">🏅 שיא אישי: {best} נקודות{bestStreak > 1 ? ` · רצף הכי טוב: ${bestStreak}` : ""}</p>
      )}
      <p className="start-note">רמז ראשון חינם · כל רמז נוסף מוריד מהשווי · נחשו לפני שנגמרות הנקודות</p>
    </div>
  );
}
