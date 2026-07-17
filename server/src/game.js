// Server-side round logic: the answer never reaches the client until the round ends.
const crypto = require("crypto");
const db = require("./db");

const ERAS = {
  "90s":  { start: 1990, end: 2000, label: "1990–2000" },
  "00s":  { start: 2000, end: 2010, label: "2000–2010" },
  "10s":  { start: 2010, end: 2100, label: "2010–היום" },
  "all":  { start: 1990, end: 2100, label: "כל התקופות" },
};
const COSTS = [0, 8, 8, 10, 10, 12, 12, 15, 15];
const rounds = new Map(); // roundId -> state
const ROUND_TTL = 1000 * 60 * 60; // 1h

const norm = (s) => s.toLowerCase().replace(/["'׳״`´\-\.]/g, "").replace(/\s+/g, " ").trim();

function playersInEra(eraKey) {
  const era = ERAS[eraKey] || ERAS.all;
  return db.prepare(`
    SELECT id FROM players
    WHERE career_start <= ? AND COALESCE(career_end, 2100) >= ?
  `).all(era.end, era.start).map((r) => r.id);
}

function fullPlayer(id) {
  const p = db.prepare("SELECT * FROM players WHERE id = ?").get(id);
  p.leagues = db.prepare("SELECT league FROM player_leagues WHERE player_id=? ORDER BY ord").all(id).map((r) => r.league);
  p.clubs   = db.prepare("SELECT club FROM player_clubs WHERE player_id=? ORDER BY ord").all(id).map((r) => r.club);
  return p;
}

function buildClues(p) {
  const NOW = new Date().getFullYear();
  const age = (p.retired || NOW) - p.born;
  const status = p.retired ? `פרש ב-${p.retired}` : "עדיין פעיל";
  const c = [
    { k: "תפקיד",     v: `${p.position} · ${status}`,           icon: "🎯" },
    { k: "ליגות",     v: p.leagues.join(" · "),                  icon: "🏟️" },
    { k: "תקופה",     v: p.career_end ? `שיחק בין ${p.career_start} ל-${p.career_end}` : `משחק מאז ${p.career_start}`, icon: "📅" },
    { k: "גיל",       v: `יליד ${p.born}${p.retired ? ` (פרש בגיל ${age} בערך)` : ` (בן ${age} בערך)`}`, icon: "🎂" },
    { k: "לאום",      v: p.nationality,                          icon: "🌍" },
    { k: "עובדה",     v: p.fact,                                 icon: "💡" },
    { k: "קבוצה",     v: p.clubs[0],                             icon: "⚽" },
  ];
  if (p.clubs.length > 1) c.push({ k: "ועוד קבוצה", v: p.clubs[1], icon: "⚽" });
  if (p.shirt_num) c.push({ k: "מס' חולצה", v: String(p.shirt_num), icon: "👕" });
  c.push({ k: "אות פותחת", v: `שם המשפחה מתחיל ב-"${p.name_he.trim().split(" ").slice(-1)[0][0]}"`, icon: "🔤" });
  return c;
}

function gc() {
  const now = Date.now();
  for (const [id, r] of rounds) if (now - r.created > ROUND_TTL) rounds.delete(id);
}
setInterval(gc, 1000 * 60 * 10).unref();

function startRound(eraKey, excludeIds = []) {
  const pool = playersInEra(eraKey).filter((id) => !excludeIds.includes(id));
  const ids = pool.length ? pool : playersInEra(eraKey);
  const playerId = ids[crypto.randomInt(ids.length)];
  const player = fullPlayer(playerId);
  const clues = buildClues(player);
  const id = crypto.randomBytes(9).toString("base64url");
  const round = {
    id, playerId, era: eraKey, clues, clueIdx: 1, pot: 100,
    guessed: new Set(), done: false, created: Date.now(),
  };
  rounds.set(id, round);
  return {
    roundId: id, pot: 100, totalClues: clues.length,
    clues: [clues[0]], era: ERAS[eraKey] ? eraKey : "all",
  };
}

function hint(roundId) {
  const r = rounds.get(roundId);
  if (!r || r.done) return null;
  if (r.clueIdx >= r.clues.length) return { pot: r.pot, clue: null, exhausted: true };
  const cost = COSTS[Math.min(r.clueIdx, COSTS.length - 1)];
  r.pot = Math.max(10, r.pot - cost);
  const clue = r.clues[r.clueIdx++];
  return { pot: r.pot, clue, cost, exhausted: r.clueIdx >= r.clues.length };
}

function publicPlayer(p) {
  return {
    id: p.id, nameHe: p.name_he, nameEn: p.name_en, nationality: p.nationality,
    position: p.position, born: p.born, retired: p.retired,
    leagues: p.leagues, clubs: p.clubs, shirtNum: p.shirt_num, fact: p.fact,
  };
}

function guess(roundId, name) {
  const r = rounds.get(roundId);
  if (!r || r.done) return null;
  const target = fullPlayer(r.playerId);
  const guessed = db.prepare("SELECT * FROM players WHERE lower(name_en)=? OR name_he=?")
    .get(norm(name), name.trim());
  const q = norm(name);
  const hit = norm(target.name_en) === q || norm(target.name_he) === q;
  if (hit) {
    r.done = true;
    return { correct: true, pot: r.pot, player: publicPlayer(target) };
  }
  if (!r.guessed.has(q)) { r.guessed.add(q); r.pot = Math.max(0, r.pot - 10); }
  const dead = r.pot <= 0 && r.clueIdx >= r.clues.length;
  if (dead) r.done = true;
  return {
    correct: false, pot: r.pot,
    guessedName: guessed ? guessed.name_he : name,
    gameOver: dead, player: dead ? publicPlayer(target) : undefined,
  };
}

function reveal(roundId) {
  const r = rounds.get(roundId);
  if (!r) return null;
  r.done = true;
  return { player: publicPlayer(fullPlayer(r.playerId)) };
}

function suggest(q, eraKey) {
  q = norm(q);
  if (q.length < 2) return [];
  const ids = new Set(playersInEra(eraKey));
  const all = db.prepare("SELECT id, name_he h, name_en e FROM players").all();
  const out = [];
  for (const p of all) {
    if (!ids.has(p.id)) continue;
    if (norm(p.h).includes(q) || norm(p.e).includes(q)) out.push({ h: p.h, e: p.e });
    if (out.length >= 6) break;
  }
  return out;
}

function eras() {
  return Object.entries(ERAS).map(([key, e]) => ({
    key, label: e.label, count: playersInEra(key).length,
  }));
}

module.exports = { startRound, hint, guess, reveal, suggest, eras, rounds, fullPlayer };
