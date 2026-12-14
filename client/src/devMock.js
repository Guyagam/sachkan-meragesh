// DEV ONLY (open the app with ?mock): runs the whole game in the browser with the
// shared engine so screens can be reviewed without an account. The real build
// never includes this file — api.js only imports it behind import.meta.env.DEV.
import {
  CLASSIC_MIX, DAILY_MIX, ERAS, buildClues, createRound, drawDeck, giveUp, matchTitle,
  nameIndex, nextCost, normalizePlayers, perfectBonus, playersInEra, submitGuess, takeHint, randomSeed,
} from "@sm/engine";
import raw from "./data/players.json";
import photos from "./data/photos.json";

const all = normalizePlayers(raw);
const YEAR = new Date().getFullYear();
let match = null;

const view = () => {
  const p = match.deck[match.idx], clues = buildClues(p, YEAR), s = match.state;
  return { matchId: "mock", roundId: "r" + match.idx, idx: match.idx, total: match.deck.length, mode: match.mode, era: match.era,
    pot: s.pot, clues: clues.slice(0, s.clueIdx), totalClues: clues.length, nextCost: nextCost(s, clues) };
};
const reveal = (p) => ({ ...p, photoUrl: photos[String(p.id)] ?? null });
const open = () => { match.state = createRound(match.deck[match.idx], Date.now()); };

export const api = {
  eras: async () => Object.entries(ERAS).map(([key, e]) => ({ key, label: e.label, count: playersInEra(all, key).length })),
  newRound: async (era, _x, mode = "classic") => {
    if (!match) {
      const m = mode === "daily";
      match = { mode, era: m ? "all" : era, idx: 0, cards: [],
        deck: drawDeck(all, { seed: randomSeed(), era: m ? "all" : era, mix: m ? DAILY_MIX : CLASSIC_MIX, order: m ? "ascending" : "shuffled" }) };
      open(); return view();
    }
    const s = match.state, p = match.deck[match.idx];
    if (s.outcome && !match.cards[match.idx])
      match.cards[match.idx] = { id: p.id, nameHe: p.nameHe, pts: s.pot, score: s.score, won: s.outcome === "won" };
    if (match.idx + 1 < match.deck.length) { match.idx++; open(); return view(); }
    const total = match.cards.reduce((a, c) => a + c.score, 0) + perfectBonus(match.cards);
    return { finished: true, total, bonus: perfectBonus(match.cards), title: matchTitle(total, match.cards.length), cards: match.cards, mode: match.mode };
  },
  startMatch: async () => { match = null; },
  endMatch: () => { match = null; },
  hint: async () => {
    const h = takeHint(match.state, buildClues(match.deck[match.idx], YEAR));
    match.state = h.state;
    return { pot: h.state.pot, clue: h.clue, cost: h.cost, nextCost: h.nextCost, exhausted: h.exhausted };
  },
  guess: async (_id, name) => {
    const p = match.deck[match.idx];
    const g = all.find((x) => x.nameHe === name || x.nameEn === name);
    if (!g) throw Object.assign(new Error("invalid_guess"), { code: "invalid_guess" });
    const res = submitGuess(match.state, p, g.id, Date.now());
    match.state = res.state;
    if (res.correct) return { correct: true, pot: res.state.pot, score: res.score, player: reveal(p) };
    return { correct: false, pot: res.state.pot, penalty: res.penalty, guessedName: g.nameHe, gameOver: res.gameOver, player: res.gameOver ? reveal(p) : undefined };
  },
  reveal: async () => { const p = match.deck[match.idx]; match.state = giveUp(match.state, Date.now()); return { player: reveal(p) }; },
  suggest: async (q) => {
    const { suggestNames } = await import("@sm/engine");
    return suggestNames(nameIndex(all), q).map((n) => ({ h: n.he, e: n.en }));
  },
  photo: async (id) => ({ url: photos[String(id)] ?? null }),
};
