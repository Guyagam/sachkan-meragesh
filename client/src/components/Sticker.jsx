import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";

export default function Sticker({ round, revealed, player, won, sound }) {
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

  return (
    <div ref={ref} key={round} className={`sticker deal ${revealed ? "flipped" : ""} ${won ? "won" : ""}`}>
      <div className="sticker-inner">
        <div className="face front">
          <div className="q">?</div>
          <div className="silhouette">🕴️</div>
          <div className="tag">מדבקת זהב · סיבוב {round}</div>
        </div>
        <div className="face back">
          <div className={`photo ${loading ? "loading" : ""}`}>
            {photo ? <img src={photo} alt={player?.nameHe || ""} />
              : (!loading && player ? player.nameHe.split(" ").map((w) => w[0]).join("") : "👤")}
          </div>
          <div className="nameplate">
            <b>{player?.nameHe}</b>
            <span>{player ? `${player.nameEn} · ${player.nationality}` : ""}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
