export type Tier = 1 | 2 | 3;
export type EraKey = "90s" | "00s" | "10s" | "all";

/** A row of players.json, as stored on disk (short keys). */
export interface RawPlayer {
  e: string;            // English name
  h: string;            // Hebrew name
  nat: string;          // nationality (Hebrew)
  pos: string;          // position (Hebrew)
  b: number;            // birth year
  r: number;            // retirement year, 0 = active
  lg: string[];         // leagues
  cl: string[];         // clubs, most associated first
  num: number;          // shirt number, 0 = no clue
  f: string;            // fact
  w?: string | null;    // Wikipedia title (photo lookup only)
  y?: [number, number | null]; // career [start, end]
  t?: Tier;             // difficulty tier (1 = global icon, 3 = niche)
}

export interface Player {
  id: number;
  nameEn: string;
  nameHe: string;
  nationality: string;
  position: string;
  born: number;
  retired: number | null;
  careerStart: number;
  careerEnd: number | null;
  shirtNum: number | null;
  fact: string;
  leagues: string[];
  clubs: string[];
  /** The club he is best known for (the most famous of his clubs). Shown in the free opener. */
  knownClub: string;
  tier: Tier;
}

export interface Clue {
  k: string; // category label (Hebrew)
  v: string; // clue text
}

export type Outcome = "won" | "lost" | "gave_up";

/** Everything the server needs to persist for one card. Plain JSON, no Sets. */
export interface RoundState {
  playerId: number;
  clueIdx: number;     // how many clues are visible (>= 1)
  pot: number;         // current value, 0..100
  guessed: number[];   // wrong player ids already charged
  shownAt: number;     // epoch ms, server clock
  endedAt: number | null;
  outcome: Outcome | null;
  score: number;       // final card score (0 unless won)
}
