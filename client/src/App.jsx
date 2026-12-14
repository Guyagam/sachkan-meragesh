import React, { useEffect, useState } from "react";
import StartScreen from "./components/StartScreen.jsx";
import GameScreen from "./components/GameScreen.jsx";
import Intro from "./components/Intro.jsx";
import Leaderboard from "./components/Leaderboard.jsx";
import AuthScreen from "./components/AuthScreen.jsx";
import { supabase } from "./supabase.js";
import { useSound } from "./hooks/useSound.js";
import { api, MOCK } from "./api.js";

export default function App() {
  const [screen, setScreen] = useState("start");
  const [era, setEra] = useState(null);
  const [mode, setMode] = useState("classic");
  const [eras, setEras] = useState([]);
  const [gameKey, setGameKey] = useState(0);
  const [intro, setIntro] = useState(() => !sessionStorage.getItem("sm_intro_seen"));
  const sound = useSound();
  const [session, setSession] = useState(undefined); // undefined = still checking

  useEffect(() => {
    if (MOCK) { setSession({ mock: true }); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => { api.eras().then(setEras).catch(() => {}); }, []);
  const endIntro = () => { sessionStorage.setItem("sm_intro_seen", "1"); setIntro(false); };

  return (
    <div className="app">
      <div className="stadium" aria-hidden="true">
        <div className="floodlights" /><div className="crowd" /><div className="pitch" /><div className="vignette" />
      </div>
      <div className="grain" aria-hidden="true" />
      {intro && <Intro onDone={endIntro} />}
      {!intro && session === null && <div className="screen screen-auth"><AuthScreen /></div>}
      {!intro && session && (
        <div className={`screen screen-${screen}`} key={screen}>
          {screen === "start" && (
            <button className="logout" onClick={() => supabase.auth.signOut()}>התנתקות</button>
          )}
          {screen === "start" && (
            <StartScreen eras={eras} sound={sound}
              onPick={(k, m = "classic") => { sound.play("click"); setEra(k); setMode(m); setScreen("game"); }}
              onBoard={() => { sound.play("click"); setScreen("board"); }} />
          )}
          {screen === "game" && (
            <GameScreen key={gameKey} era={era} mode={mode} eras={eras} sound={sound}
              onRestart={() => { sound.play("click"); setGameKey((k) => k + 1); }}
              onExit={() => { sound.play("click"); setScreen("start"); }} />
          )}
          {screen === "board" && <Leaderboard onExit={() => { sound.play("click"); setScreen("start"); }} />}
        </div>
      )}
    </div>
  );
}
