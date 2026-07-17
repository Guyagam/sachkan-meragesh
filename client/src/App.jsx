import React, { useEffect, useState } from "react";
import StartScreen from "./components/StartScreen.jsx";
import GameScreen from "./components/GameScreen.jsx";
import { useSound } from "./hooks/useSound.js";
import { api } from "./api.js";

export default function App() {
  const [screen, setScreen] = useState("start");
  const [era, setEra] = useState(null);
  const [eras, setEras] = useState([]);
  const sound = useSound();

  useEffect(() => { api.eras().then(setEras).catch(() => {}); }, []);

  return (
    <div className="app">
      <div className="floodlights" aria-hidden="true" />
      {screen === "start" && (
        <StartScreen eras={eras} sound={sound}
          onPick={(k) => { sound.play("click"); setEra(k); setScreen("game"); }} />
      )}
      {screen === "game" && (
        <GameScreen era={era} eras={eras} sound={sound}
          onExit={() => { sound.play("click"); setScreen("start"); }} />
      )}
    </div>
  );
}
