import React, { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import Board from "./Board.jsx";
import Sticker from "./Sticker.jsx";
import GuessDock from "./GuessDock.jsx";
import Icon, { CLUE_ICON } from "./Icon.jsx";
import Summary from "./Summary.jsx";

const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (_) {} };
let chipId = 0;

export default function GameScreen({ era, mode = "classic", eras, sound, onExit, onRestart }) {
  const [round, setRound] = useState(null);      // server round payload
  const [roundNum, setRoundNum] = useState(0);
  const [clues, setClues] = useState([]);
  const [pot, setPot] = useState(100);
  const [total, setTotal] = useState(0);
  const [gain, setGain] = useState(0);           // points the last won card added
  const [streak, setStreak] = useState(0);
  const [player, setPlayer] = useState(null);    // revealed player
  const [won, setWon] = useState(false);
  const [done, setDone] = useState(false);
  const [verdict, setVerdict] = useState(null);
  const [exhausted, setExhausted] = useState(false);
  const [wrongs, setWrongs] = useState([]);
  const [nextCost, setNextCost] = useState(8);
  const [cards, setCards] = useState([]);        // finished cards this match
  const [matchOver, setMatchOver] = useState(false);
  const [result, setResult] = useState(null);     // final summary, computed by the server
  const [fatal, setFatal] = useState("");
  const [chips, setChips] = useState([]);
  const [flash, setFlash] = useState("");
  const [stinger, setStinger] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [confetti, setConfetti] = useState([]);
  const cluesRef = useRef(null);
  const totalClues = round?.totalClues || 9;
  const eraLabel = eras.find((e) => e.key === era)?.label || "";

  const addChip = (cell, text, plus) => {
    const id = ++chipId;
    setChips((c) => [...c, { id, cell, text, plus }]);
    setTimeout(() => setChips((c) => c.filter((x) => x.id !== id)), 1000);
  };
  const shakeScreen = () => {
    const el = document.querySelector(".screen"); if (!el) return;
    el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake");
  };
  const doFlash = (kind) => { setFlash(""); requestAnimationFrame(() => setFlash(kind)); };

  const newRound = useCallback(async () => {
    let r;
    try { r = await api.newRound(era, null, mode); }
    catch (e) { setFatal(e.code === "already_played_today" ? "כבר שיחקת את האתגר היומי היום. נתראה מחר!" : "אין חיבור לשרת. נסה שוב."); return; }
    setRound(r); setClues(r.clues); setPot(r.pot); setNextCost(r.nextCost);
    setPlayer(null); setWon(false); setDone(false); setVerdict(null); setExhausted(false); setWrongs([]);
    setRoundNum((n) => n + 1);
    setStinger(true); setTimeout(() => setStinger(false), 1100);
    sound.play("whistle");
  }, [era, mode]); // eslint-disable-line

  useEffect(() => { api.endMatch(); newRound(); }, [newRound]);
  const matchLen = round?.total || 10;

  // clues panel scrolls internally (the page itself never scrolls) —
  // keep the newest clue in view
  useEffect(() => {
    const el = cluesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [clues]);

  // pts = the pot the card was won with (sets its colour); score = what it added
  const record = (p, pts, didWin, score = 0) =>
    setCards((c) => [...c, { id: p.id, nameHe: p.nameHe, pts, score, won: didWin }]);

  const lastCard = cards.length >= matchLen;
  const next = async () => {
    if (!lastCard) { newRound(); return; }
    let fin;
    try { fin = await api.newRound(era, null, mode); } catch { setFatal("אין חיבור לשרת. נסה שוב."); return; }
    api.endMatch();
    for (const key of ["sm_best_total", `sm_best_${era}`])
      if (fin.total > (Number(localStorage.getItem(key)) || 0)) localStorage.setItem(key, String(fin.total));
    setResult(fin); setTotal(fin.total); setMatchOver(true); sound.play("final");
  };
  useEffect(() => {
    if (streak > (Number(localStorage.getItem("sm_best_streak")) || 0))
      localStorage.setItem("sm_best_streak", String(streak));
  }, [streak]);

  const hint = async () => {
    if (!round || done) return;
    const h = await api.hint(round.roundId);
    if (!h) return;
    if (h.clue) { setClues((c) => [...c, h.clue]); addChip("pot", `−${h.cost}`); sound.play("kick"); }
    setPot(h.pot); setExhausted(h.exhausted); setNextCost(h.nextCost);
  };

  const fireConfetti = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colors = ["#e8c15a", "#f6eedc", "#b98a2f", "#7ec8a3", "#d64541"];
    setConfetti(Array.from({ length: 110 }, (_, i) => ({
      id: i + Date.now(), left: Math.random() * 100, foil: i % 4 === 0, round: i % 4 === 3,
      color: colors[i % colors.length], dur: 2.2 + Math.random() * 2, delay: Math.random() * 0.5, rot: Math.random() * 360,
    })));
    setTimeout(() => setConfetti([]), 5200);
  };

  const guess = async (name) => {
    if (!round || done) return;
    const g = await api.guess(round.roundId, name);
    if (!g) return;
    setPot(g.pot);
    if (g.correct) {
      setPlayer(g.player); setWon(true); setDone(true);
      setTotal((t) => t + g.score); setGain(g.score); setStreak((s) => s + 1); record(g.player, g.pot, true, g.score);
      addChip("total", `+${g.score}`, true);
      setVerdict({ kind: "win", text: `בול! ${g.player.nameHe}` });
      doFlash("good"); sound.play("goal"); buzz([30, 50, 30, 50, 120]); fireConfetti();
    } else {
      if (g.penalty) addChip("pot", `−${g.penalty}`);
      setShakeKey((k) => k + 1); shakeScreen();
      sound.play("ooh"); buzz([60, 40, 60]); doFlash("bad");
      if (g.gameOver) {
          setPlayer(g.player); setDone(true); setStreak(0); sound.play("groan"); record(g.player, 0, false);
        setVerdict({ kind: "lose", text: `נגמרו הנקודות… זה היה ${g.player.nameHe}` });
      } else {
        setWrongs((w) => (w.includes(g.guessedName) ? w : [...w, g.guessedName]));
        setVerdict({ kind: "lose", text: `לא ${g.guessedName}… נסה שוב${g.penalty ? ` (−${g.penalty})` : ""}` });
      }
    }
  };

  const giveUp = async () => {
    if (!round || done) return;
    const r = await api.reveal(round.roundId);
    if (!r) return;
    setPlayer(r.player); setDone(true); setPot(0); setStreak(0); sound.play("groan"); record(r.player, 0, false);
    setVerdict({ kind: "lose", text: `התשובה: ${r.player.nameHe}` });
  };

  if (fatal)
    return <div className="wrap summary"><p className="sum-kicker">{fatal}</p><button className="btn-go" onClick={onExit}>חזרה</button></div>;
  if (matchOver)
    return <Summary era={era} eraLabel={eraLabel} total={result.total} bonus={result.bonus} title={result.title} cards={result.cards} sound={sound}
      onRestart={onRestart} onExit={onExit} />;

  return (
    <div className="wrap game">
      <header className="hud">
        <button className="icon-btn" onClick={onExit} aria-label="חזרה למסך הפתיחה"><Icon name="back" /></button>
        <div className="round-chip">קלף {roundNum} מתוך {matchLen}<small><bdi>{eraLabel}</bdi></small></div>
        <button className="icon-btn" onClick={sound.toggle} aria-label={sound.muted ? "הפעל צליל" : "השתק"}><Icon name={sound.muted ? "mute" : "sound"} /></button>
      </header>
      <Board total={total} streak={streak} pot={pot} chips={chips} />

      <div className="stage">
        <section className="sticker-zone">
          <Sticker round={roundNum} revealed={done} player={player} won={won} pot={pot} sound={sound} />
          {won && <div className="burst" key={`b${roundNum}`}>+{gain}</div>}
          <div className="meter">
            {Array.from({ length: totalClues }, (_, i) => <i key={i} className={i < clues.length ? "on" : ""} />)}
          </div>
          <div className={`verdict ${verdict?.kind || ""}`} role="status" aria-live="polite">{verdict?.text}</div>
        </section>

        <section className="panel">
          <div className="clues" ref={cluesRef}>
            {clues.map((c, i) => (
              <div className="clue" key={i}>
                <span className="ic"><Icon name={CLUE_ICON[c.k] || "spark"} size={18} /></span>
                <span className="txt">
                  <span className="k">{c.k}</span>
                  <span className="v">{c.v}</span>
                </span>
              </div>
            ))}
            {!done && !exhausted && (
              <div className="clue locked" aria-hidden="true">
                <span className="ic"><Icon name="lock" size={16} /></span>
                <span className="txt"><span className="k">הרמז הבא</span><span className="v">עולה {nextCost} נקודות</span></span>
              </div>
            )}
          </div>
          {wrongs.length > 0 && (
            <div className="wrongs" aria-label="ניחושים שגויים">
              {wrongs.map((w) => <span key={w}>{w}</span>)}
            </div>
          )}
          {!done && (
            <div className="actions">
              <button className="btn-hint" disabled={exhausted} onClick={hint}>
                <Icon name="spark" size={18} />
                <span>{exhausted ? "נגמרו הרמזים" : "רמז נוסף"}</span>
                {!exhausted && nextCost != null && <span className="cost">−{nextCost}</span>}
              </button>
              <button className="btn-quit" onClick={giveUp}><Icon name="flag" size={16} />מוותר</button>
            </div>
          )}
          <GuessDock era={era} disabled={done} onGuess={guess} onNext={next} nextLabel={lastCard ? "לסיכום המשחק" : "לקלף הבא"} showNext={done} shakeKey={shakeKey} />
          <p className="note">כל רמז נוסף מוריד מהשווי. ניחוש שגוי מוריד 10, ובשווי 0 הקלף אבוד.</p>
        </section>
      </div>

      {stinger && <div className="stinger"><span>{roundNum === matchLen ? "קלף אחרון" : `קלף ${roundNum}`}</span></div>}
      <div className={`flash ${flash}`} />
      <div className="confetti">
        {confetti.map((c) => (
          <i key={c.id} className={c.foil ? "foil" : c.round ? "round" : ""}
            style={{ left: `${c.left}vw`, background: c.foil ? undefined : c.color,
              animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s`, transform: `rotate(${c.rot}deg)` }} />
        ))}
      </div>
    </div>
  );
}
