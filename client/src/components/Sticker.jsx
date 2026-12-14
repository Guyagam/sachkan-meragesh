import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";

export default function Sticker({ round, revealed, player, won, pot = 0, sound }) {
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);

  useEffect(() => { // fetch photo when revealed
    setPhoto(null);
    if (!revealed || !player) return;
    let alive = true;
    setLoading(true);
    sound.play("flip");
    api.photo(player.id).then((d) => { if (alive) { setPhoto(d.url); setLoading(false); } })
      .catch(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [revealed, player]); // eslint-disable-line

  useEffect(() => { // desktop 3D tilt
    const el = ref.current;
    if (!el || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 12}deg)`;
      el.style.animation = "none";
    };
    const leave = () => { el.style.transform = ""; el.style.animation = ""; };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, []);

  const tier = !won ? "lost" : pot >= 70 ? "gold" : pot >= 40 ? "silver" : "bronze";
  const initials = player ? player.nameHe.split(" ").map((w) => w[0]).join("") : "";

  return (
    <div ref={ref} key={round} className={`sticker deal ${revealed ? "flipped" : ""} ${won ? "won" : ""}`}>
      <div className="sticker-inner">
        <div className="face front">
          <div className="inner-frame" />
          <svg className="silhouette" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="34" r="17" fill="currentColor" />
            <path d="M14 96c0-24 15-38 36-38s36 14 36 38z" fill="currentColor" />
          </svg>
          <div className="q">?</div>
          <div className="tag">מי אני?</div>
        </div>
        <div className={`face back tier-${tier}`}>
          <div className="fut-head">
            <div className="rating"><b>{won ? pot : "—"}</b><span>{player?.position}</span></div>
            <div className={`photo ${loading ? "loading" : ""}`}>
              {photo ? <img src={photo} alt={player?.nameHe || ""} /> : (!loading && player ? initials : "")}
            </div>
          </div>
          <div className="fut-info">
            <b>{player?.nameHe}</b>
            <span className="en">{player?.nameEn}</span>
            <div className="fut-stats">
              <span>{player?.nationality}</span>
              <span>{player?.clubs?.[0]}</span>
              <span>{player?.born}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
