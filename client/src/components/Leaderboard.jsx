import React, { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import { supabase } from "../supabase.js";
import { MOCK } from "../api.js";

const TABS = [
  { key: "daily", label: "היום" },
  { key: "season", label: "החודש" },
];

const MOCK_ROWS = [
  { rank: 1, username: "מסי_פאן", score: 940 }, { rank: 2, username: "Dana", score: 870 },
  { rank: 3, username: "רונאלדו7", score: 810 }, { rank: 4, username: "guy", score: 640 },
  { rank: 5, username: "אבי", score: 420 },
];

async function load(tab) {
  if (MOCK) return MOCK_ROWS;
  const now = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
  const q = tab === "daily"
    ? supabase.from("leaderboard_daily").select("rank,username,score").eq("daily_date", now.slice(0, 10)).order("rank").limit(50)
    : supabase.from("leaderboard_season").select("rank,username,points").eq("season", now.slice(0, 7) + "-01").order("rank").limit(50);
  const { data, error } = await q;
  if (error) throw error;
  return tab === "daily" ? data : data.map((r) => ({ ...r, score: r.points }));
}

export default function Leaderboard({ onExit, me }) {
  const [tab, setTab] = useState("daily");
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let live = true;
    setRows(null); setErr(false);
    load(tab).then((r) => live && setRows(r)).catch(() => live && setErr(true));
    return () => { live = false; };
  }, [tab]);

  return (
    <div className="board-screen wrap">
      <button className="back-btn" onClick={onExit}><Icon name="back" size={18} />חזרה</button>
      <h2 className="lb-title"><Icon name="trophy" size={26} />טבלת האלופים</h2>
      <div className="lb-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key}
            className={tab === t.key ? "on" : ""} onClick={() => setTab(t.key)}>{t.label}</button>
        ))}
      </div>
      <p className="lb-sub">{tab === "daily" ? "האתגר היומי של היום, לפי ניקוד" : "סך הנקודות מכל המשחקים החודש"}</p>
      {err && <p className="lb-empty">לא הצלחנו לטעון את הטבלה. נסו שוב עוד רגע.</p>}
      {!err && rows === null && <p className="lb-empty">טוען…</p>}
      {rows && rows.length === 0 && (
        <p className="lb-empty">{tab === "daily" ? "עוד אף אחד לא סיים את האתגר היומי היום. תהיו הראשונים." : "עוד אין נקודות החודש. שחקו משחק ותופיעו כאן."}</p>
      )}
      {rows && rows.length > 0 && (
        <ol className="lb-list">
          {rows.map((r) => (
            <li key={`${r.rank}-${r.username}`} className={`lb-row r${r.rank <= 3 ? r.rank : ""}${r.username === me ? " me" : ""}`}>
              <span className="lb-rank">{r.rank}</span>
              <span className="lb-name">{r.username}</span>
              <span className="lb-score">{r.score}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
