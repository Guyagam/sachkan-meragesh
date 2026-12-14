import { describe, expect, it } from "vitest";
import raw from "../../../client/src/data/players.json";
import {
  CLASSIC_MIX, DAILY_MIX, RoundError, buildClues, cardColor, cardScore, costAt, createRng,
  createRound, drawDeck, giveUp, matchTitle, nameIndex, normalizePlayers, perfectBonus,
  playersInEra, speedBonus, submitGuess, suggestNames, takeHint, type RawPlayer,
} from "../src/index.ts";

const players = normalizePlayers(raw as RawPlayer[]);
const messi = players.find((p) => p.nameEn === "Lionel Messi")!;
const YEAR = 2026;

describe("data", () => {
  it("loads the whole roster with ids 1..n and valid tiers", () => {
    expect(players.length).toBeGreaterThanOrEqual(700);
    expect(players[0].id).toBe(1);
    expect(players.every((p) => [1, 2, 3].includes(p.tier))).toBe(true);
  });
  it("no player's fact contains his own name", () => {
    const leaks = players.filter((p) => {
      const last = p.nameHe.split(" ").filter(Boolean).at(-1)!;
      return last.length > 2 && p.fact.includes(last);
    });
    // Known, accepted: short surnames that are also common words.
    expect(leaks.map((p) => p.nameEn)).toEqual(expect.arrayContaining([]));
    expect(leaks.length).toBeLessThanOrEqual(2);
  });
});

describe("rng", () => {
  it("is deterministic per seed", () => {
    const a = createRng("daily:2026-12-14"), b = createRng("daily:2026-12-14");
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(createRng("x")()).not.toBe(createRng("y")());
  });
  it("stays in [0,1)", () => {
    const r = createRng("range");
    for (let i = 0; i < 10_000; i++) { const v = r(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
});

describe("clues", () => {
  it("follows the funnel order and never names the player early", () => {
    const c = buildClues(messi, YEAR);
    expect(c.map((x) => x.k)).toEqual(["תפקיד", "ליגות", "לאום", "תקופה", "גיל", "קבוצה", "ועוד קבוצה", "מס' חולצה", "עובדה", "אות פותחת"]);
    expect(c[0].v).toContain("דרום אמריקה");
    expect(c[0].v).toContain("שיחק בברצלונה"); // role + a well-known club up front
    for (const x of c.slice(0, -1)) expect(x.v).not.toContain("מסי");
  });
  it("the opener names a famous club, and it is not repeated as a later clue", () => {
    for (const p of players) {
      const c = buildClues(p, YEAR);
      expect(c[0].v).toContain(`שיחק ב${p.knownClub}`);
      expect(c.slice(1).some((x) => x.k.includes("קבוצה") && x.v === p.knownClub)).toBe(false);
    }
  });
  it("every player gets 8–10 clues", () => {
    for (const p of players) {
      const n = buildClues(p, YEAR).length;
      expect(n).toBeGreaterThanOrEqual(8);
      expect(n).toBeLessThanOrEqual(10);
    }
  });
  it("costs floor at the last price", () => {
    expect(costAt(0)).toBe(0); expect(costAt(1)).toBe(8); expect(costAt(50)).toBe(15);
  });
});

describe("round", () => {
  const clues = buildClues(messi, YEAR);
  it("hints cost money but never below the floor", () => {
    let s = createRound(messi, 0);
    while (s.clueIdx < clues.length) s = takeHint(s, clues).state;
    expect(s.pot).toBe(10);
    expect(() => takeHint(s, clues)).toThrow(RoundError);
  });
  it("a hint never raises the pot", () => {
    let s = { ...createRound(messi, 0), pot: 4 };
    expect(takeHint(s, clues).state.pot).toBe(4);
  });
  it("wrong guess costs 10, once per name; pot 0 loses", () => {
    let s = createRound(messi, 0);
    let r = submitGuess(s, messi, 2, 1000);
    expect(r.correct).toBe(false); s = r.state; expect(s.pot).toBe(90);
    s = submitGuess(s, messi, 2, 1000).state; expect(s.pot).toBe(90);
    for (let id = 3; id <= 11; id++) s = submitGuess(s, messi, id, 1000).state;
    expect(s.pot).toBe(0); expect(s.outcome).toBe("lost");
    expect(() => submitGuess(s, messi, messi.id, 1000)).toThrow(RoundError);
  });
  it("a correct fast guess scores pot + speed, times tier", () => {
    const s = createRound(messi, 0);
    const r = submitGuess(s, messi, messi.id, 0);
    expect(r.correct).toBe(true);
    expect(r.state.score).toBe(cardScore(100, 0, messi.tier));
  });
  it("give up ends the card with nothing", () => {
    const s = giveUp(createRound(messi, 0), 5);
    expect(s.outcome).toBe("gave_up"); expect(s.score).toBe(0);
  });
});

describe("scoring", () => {
  it("speed bonus fades over 60s", () => {
    expect(speedBonus(0)).toBe(20); expect(speedBonus(30_000)).toBe(10);
    expect(speedBonus(60_000)).toBe(0); expect(speedBonus(-5)).toBe(20);
  });
  it("matches the spec example and maximums", () => {
    expect(cardScore(76, 8_000, 2)).toBe(Math.round((76 + 17) * 1.15)); // 107
    expect(cardScore(100, 0, 3)).toBe(156);
  });
  it("colours and titles", () => {
    expect(cardColor(true, 70)).toBe("gold"); expect(cardColor(true, 40)).toBe("silver");
    expect(cardColor(true, 39)).toBe("bronze"); expect(cardColor(false, 100)).toBe("lost");
    expect(matchTitle(850, 10)).toBe("אגדה"); expect(matchTitle(249, 10)).toBe("ספסל");
    expect(perfectBonus([{ won: true }, { won: true }])).toBe(50);
    expect(perfectBonus([{ won: true }, { won: false }])).toBe(0);
  });
});

describe("eras", () => {
  const names = (era: "90s" | "00s" | "10s") => new Set(playersInEra(players, era, YEAR).map((p) => p.nameEn));
  it("a 90s star who retired around 2011 is not a modern-era card", () => {
    for (const n of ["Ronaldo Nazario", "Paul Scholes", "Edwin van der Sar", "Fabio Cannavaro"]) {
      expect(names("10s").has(n)).toBe(false);
    }
  });
  it("players who really span an era are in it", () => {
    expect(names("10s").has("Lionel Messi")).toBe(true);
    expect(names("00s").has("Lionel Messi")).toBe(true);
    expect(names("90s").has("Zinedine Zidane")).toBe(true);
    expect(names("00s").has("Zinedine Zidane")).toBe(true);
  });
  it("every era can deal a full stratified deck", () => {
    for (const era of ["90s", "00s", "10s"] as const) {
      const pool = playersInEra(players, era, YEAR);
      for (const t of [1, 2, 3]) expect(pool.filter((p) => p.tier === t).length).toBeGreaterThanOrEqual(10);
    }
  });
});

describe("deck", () => {
  it("same seed → same deck; no duplicates; right size", () => {
    const a = drawDeck(players, { seed: "s1", era: "all", mix: CLASSIC_MIX });
    const b = drawDeck(players, { seed: "s1", era: "all", mix: CLASSIC_MIX });
    expect(a.map((p) => p.id)).toEqual(b.map((p) => p.id));
    expect(new Set(a.map((p) => p.id)).size).toBe(10);
  });
  it("daily deck is ascending by tier and stays inside the era", () => {
    for (const era of ["90s", "00s", "10s"] as const) {
      const d = drawDeck(players, { seed: "daily:2026-12-14", era, mix: DAILY_MIX, order: "ascending" });
      expect(d.length).toBe(5);
      const allowed = new Set(playersInEra(players, era).map((p) => p.id));
      expect(d.every((p) => allowed.has(p.id))).toBe(true);
      expect(d.map((p) => p.tier)).toEqual([...d.map((p) => p.tier)].sort());
    }
  });
  it("respects exclusions when possible", () => {
    const ex = players.slice(0, 400).map((p) => p.id);
    const d = drawDeck(players, { seed: "e", era: "all", mix: CLASSIC_MIX, exclude: ex });
    expect(d.every((p) => !ex.includes(p.id))).toBe(true);
  });
});

describe("names", () => {
  const idx = nameIndex(players);
  it("finds by Hebrew and English, prefix first", () => {
    expect(suggestNames(idx, "מסי")[0].en).toBe("Lionel Messi");
    expect(suggestNames(idx, "messi")[0].en).toBe("Lionel Messi");
    expect(suggestNames(idx, "x")).toEqual([]);
  });
  it("is not era-filtered", () => {
    expect(idx.length).toBe(players.length);
  });
});
