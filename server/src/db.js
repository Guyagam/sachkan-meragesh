const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "..", "data", "game.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS players (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name_en       TEXT NOT NULL UNIQUE,
  name_he       TEXT NOT NULL,
  nationality   TEXT NOT NULL,
  position      TEXT NOT NULL,
  born          INTEGER NOT NULL,
  retired       INTEGER,                 -- NULL = still active
  career_start  INTEGER NOT NULL,
  career_end    INTEGER,                 -- NULL = ongoing
  shirt_num     INTEGER,
  fact          TEXT NOT NULL,
  wiki_title    TEXT,
  photo_url     TEXT                     -- cached lazily from Wikipedia
);
CREATE TABLE IF NOT EXISTS player_leagues (
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  league    TEXT NOT NULL,
  ord       INTEGER NOT NULL,
  PRIMARY KEY (player_id, ord)
);
CREATE TABLE IF NOT EXISTS player_clubs (
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  club      TEXT NOT NULL,
  ord       INTEGER NOT NULL,
  PRIMARY KEY (player_id, ord)
);
CREATE INDEX IF NOT EXISTS idx_players_career ON players(career_start, career_end);
`);

module.exports = db;
