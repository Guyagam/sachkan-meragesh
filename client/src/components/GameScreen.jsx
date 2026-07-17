import React, { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import Board from "./Board.jsx";
import Sticker from "./Sticker.jsx";
import GuessDock from "./GuessDock.jsx";

const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (_) {} };
let chipId = 0;

export default function GameScreen({ era, eras, sound, onExit }) {
  const [round, setRound] = useState(null);      // server round payload
  const [roundNum, setRoundNum] = useState(0);
  const [clues, setClues] = useState([]);
  const [pot, setPot] = useState(100);
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(0);
  const [player, setPlayer] = useState(null);    // revealed player
  const [won, setWon] = useState(false);
  const [done, setDone] = useState(false);
  const [verdict, setVerdict] = useState(null);
  const [exhausted, setExhausted] = useState(false);
  const [chips, setChips] = useState([]);
  const [flash, setFlash] = useState("");
  const [stinger, setStinger] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [confetti, setConfetti] = useState([]);
  const excludeRef = useRef([]);
  const totalClues = round?.totalClues || 9;
  const eraLabel = eras.find((e) => e.key === era)?.label || "";

  const addChip = (cell, text, plus) => {
    const id = ++chipId;
    setChips((c) => [...c, { id, cell, text, plus }]);
    setTimeout(() => setChips((c) => c.filter((x) => x.id !== id)), 1000);
  };
  const doFlash = (kind) => { setFlash(""); requestAnimationFrame(() => setFlash(kind)); };

  const newRound = useCallback(async () => {
    const r = await api.newRound(era, excludeRef.current);
    setRound(r); setClues(r.clues); setPot(r.pot);
    setPlayer(null); setWon(false); setDone(false); setVerdict(null); setExhausted(false);
    setRoundNum((n) => n + 1);
    setStinger(true); setTimeout(() => setStinger(false), 1100);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [era]);

  useEffect(() => { newRound(); }, [newRound]);

  useEffect(() => {
    if (total > (Number(localStorage.getItem("sm_best_total")) || 0))
      localStorage.setItem("sm_best_total", String(total));
  }, [total]);
  useEffect(() => {
    if (streak > (Number(localStorage.getItem("sm_best_streak")) || 0))
      localStorage.setItem("sm_best_streak", String(streak));
  }, [streak]);

  const hint = async () => {
    if (!round || done) return;
    const h = await api.hint(round.roundId);
    if (!h) return;
    if (h.clue) { setClues((c) => [...c, h.clue]); addChip("pot", `−${h.cost}`); sound.play("hint"); }
    setPot(h.pot); setExhausted(h.exhausted);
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
    setPot(g.pot);
    if (g.correct) {
      excludeRef.current.push(g.player.id);
      setPlayer(g.player); setWon(true); setDone(true);
      setTotal((t) => t + g.pot); setStreak((s) => s + 1);
      addChip("total", `+${g.pot}`, true);
      setVerdict({ kind: "win", text: `🏆 בול! ${g.player.nameHe} · +${g.pot} נקודות` });
      doFlash("good"); sound.play("win"); buzz([30, 50, 30, 50, 120]); fireConfetti();
    } else {
      addChip("pot", "−10");
      setShakeKey((k) => k + 1);
      sound.play("wrong"); buzz([60, 40, 60]); doFlash("bad");
      if (g.gameOver) {
        excludeRef.current.push(g.player.id);
        setPlayer(g.player); setDone(true); setStreak(0); sound.play("lose");
        setVerdict({ kind: "lose", text: `נגמרו הנקודות… זה היה ${g.player.nameHe}` });
      } else {
        setVerdict({ kind: "lose", text: `לא ${g.guessedName}… נסה שוב (−10)` });
      }
    }
  };

  const giveUp = async () => {
    if (!round || done) return;
    const r = await api.reveal(round.roundId);
    excludeRef.current.push(r.player.id);
    setPlayer(r.player); setDone(true); setPot(0); setStreak(0); sound.play("lose");
    setVerdict({ kind: "lose", text: `התשובה: ${r.player.nameHe}` });
  };

  const nextCost = [0, 8, 8, 10, 10, 12, 12, 15, 15][Math.min(clues.length, 8)];

  return (
    <div className="wrap game">
      <header className="hud">
        <button className="icon-btn" onClick={onExit} aria-label="חזרה">→</button>
        <div className="hud-era">{eraLabel}</div>
        <button className="icon-btn" onClick={sound.toggle} aria-label="צליל">{sound.muted ? "🔇" : "🔊"}</button>
      </header>
      <Board total={total} streak={streak} pot={pot} chips={chips} />

      <div className="stage">
        <section className="sticker-zone">
          <Sticker round={roundNum} revealed={done} player={player} won={won} sound={sound} />
          <div className="meter">
            {Array.from({ length: totalClues }, (_, i) => <i key={i} className={i < clues.length ? "on" : ""} />)}
          </div>
          <div className={`verdict ${verdict?.kind || ""}`}>{verdict?.text}</div>
        </section>

        <section className="panel">
          <div className="clues">
            {clues.map((c, i) => (
              <div className="clue" key={i}>
                <span className="ic">{c.icon}</span>
                <span className="k">{c.k}</span>
                <span className="v">{c.v}</span>
              </div>
            ))}
          </div>
          {!done && (
            <div className="actions">
              <button className="btn-hint" disabled={exhausted} onClick={hint}>
                {exhausted ? "נגמרו הרמזים" : `רמז נוסף (−${nextCost})`}
              </button>
              <button className="btn-quit" onClick={giveUp}>אני מוותר</button>
            </div>
          )}
          <GuessDock era={era} disabled={done} onGuess={guess} onNext={newRound} showNext={done} shakeKey={shakeKey} />
          <p className="note">כל רמז נוסף מוריד מהשווי · ניחוש שגוי מוריד 10 · התמונה נחשפת רק בסוף</p>
        </section>
      </div>

      {stinger && <div className="stinger"><span>סיבוב {roundNum}</span></div>}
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
