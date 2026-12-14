// All game logic runs on the server (supabase/functions/game). The browser
// holds no roster and no answers: it sends actions and renders the replies.
import { suggestNames } from "@sm/engine";
import { supabase } from "./supabase.js";

async function call(body) {
  const { data, error } = await supabase.functions.invoke("game", { body });
  if (error) {
    let code = "network";
    try { code = (await error.context.json()).error || code; } catch { /* keep default */ }
    throw Object.assign(new Error(code), { code });
  }
  return data;
}

let names = null; // full roster of names for autocomplete (no era filter, no answers)
let erasCache = null;
let matchId = null;
const photos = new Map();

const real = {
  eras: async () => (erasCache ??= await call({ action: "eras" })),

  // First card of a match, or the next one if a match is already running.
  newRound: async (era, _exclude, mode = "classic") => {
    const r = matchId ? await call({ action: "next", matchId }) : await call({ action: "start", mode, era });
    if (r.matchId) matchId = r.matchId;
    return r;
  },
  startMatch: async (era, mode = "classic") => {
    matchId = null;
    const r = await call({ action: "start", mode, era });
    matchId = r.matchId;
    return r;
  },
  endMatch: () => { matchId = null; },

  hint: (roundId) => call({ action: "hint", roundId }),
  guess: async (roundId, name) => {
    const g = await call({ action: "guess", roundId, name });
    if (g.player) photos.set(g.player.id, g.player.photoUrl);
    return g;
  },
  reveal: async (roundId) => {
    const r = await call({ action: "giveup", roundId });
    photos.set(r.player.id, r.player.photoUrl);
    return r;
  },
  suggest: async (q) => {
    names ??= await call({ action: "names" });
    return suggestNames(names, q).map((n) => ({ h: n.he, e: n.en }));
  },
  photo: async (id) => ({ url: photos.get(id) || null }),
};

// Dev-only design harness: `?mock` plays the whole game in the browser (see devMock.js).
export const MOCK = import.meta.env.DEV && new URLSearchParams(location.search).has("mock");
const mocked = (k) => async (...a) => (await import("./devMock.js")).api[k](...a);
export const api = MOCK ? Object.fromEntries(Object.keys(real).map((k) => [k, mocked(k)])) : real;
