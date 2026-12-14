import React from "react";
import Icon from "./Icon.jsx";
import { cardColor } from "@sm/engine";

// Title and card colours come from the shared engine — see GAME_DESIGN.md
const tierOf = (c) => cardColor(c.won, c.pts);
const TIER_NAME = { gold: "זהב", silver: "כסף", bronze: "ארד", lost: "פספוס" };

export default function Summary({ era, eraLabel, total, bonus, title, cards, onRestart, onExit }) {
  const best = Number(localStorage.getItem(`sm_best_${era}`)) || 0;
  const isRecord = total > 0 && total >= best;
  const count = (t) => cards.filter((c) => tierOf(c) === t).length;

  return (
    <div className="wrap summary">
      <p className="sum-kicker">שריקת סיום · <bdi>{eraLabel}</bdi></p>
      <h1 className="sum-title">{title}</h1>
      <div className="sum-score">
        <b>{total}</b><span>נקודות</span>
      </div>
      {bonus > 0 && <p className="sum-best">כל הקלפים זוהו: בונוס +{bonus}</p>}
      {isRecord
        ? <p className="sum-record"><Icon name="trophy" size={16} />שיא חדש בתקופה הזאת</p>
        : <p className="sum-best">השיא שלך בתקופה: {best}</p>}

      <div className="sum-tally" aria-label="סיכום הקלפים">
        {["gold", "silver", "bronze", "lost"].map((t) => (
          <span key={t} className={`tally tier-${t}`}><i />{TIER_NAME[t]} {count(t)}</span>
        ))}
      </div>

      <ol className="album">
        {cards.map((c, i) => (
          <li key={c.id} className={`mini tier-${tierOf(c)}`} style={{ animationDelay: `${0.3 + i * 0.05}s` }}>
            <b>{c.won ? c.pts : "—"}</b>
            <span>{c.nameHe}</span>
          </li>
        ))}
      </ol>

      <div className="sum-actions">
        <button className="btn-next" onClick={onRestart}><Icon name="cards" size={22} />משחק חוזר</button>
        <button className="btn-quit" onClick={onExit}><Icon name="back" size={16} />לבחירת תקופה</button>
      </div>
    </div>
  );
}
