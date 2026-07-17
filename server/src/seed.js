const db = require("./db");
const players = require("../data/players.json");

const insPlayer = db.prepare(`
  INSERT OR REPLACE INTO players
  (name_en, name_he, nationality, position, born, retired, career_start, career_end, shirt_num, fact, wiki_title)
  VALUES (@e, @h, @nat, @pos, @b, @r, @cs, @ce, @num, @f, @w)
`);
const insLeague = db.prepare("INSERT INTO player_leagues (player_id, league, ord) VALUES (?, ?, ?)");
const insClub   = db.prepare("INSERT INTO player_clubs (player_id, club, ord) VALUES (?, ?, ?)");

const seed = db.transaction(() => {
  db.exec("DELETE FROM player_leagues; DELETE FROM player_clubs; DELETE FROM players;");
  for (const p of players) {
    const careerStart = p.y ? p.y[0] : p.b + 18;
    const careerEnd   = p.y ? p.y[1] : (p.r || null);
    const info = insPlayer.run({
      e: p.e, h: p.h, nat: p.nat, pos: p.pos, b: p.b,
      r: p.r || null, cs: careerStart, ce: careerEnd,
      num: p.num || null, f: p.f, w: p.w || null,
    });
    const id = info.lastInsertRowid;
    p.lg.forEach((l, i) => insLeague.run(id, l, i));
    p.cl.forEach((c, i) => insClub.run(id, c, i));
  }
});
seed();
const n = db.prepare("SELECT COUNT(*) c FROM players").get().c;
console.log(`✔ seeded ${n} players`);
