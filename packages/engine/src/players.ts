import type { EraKey, Player, RawPlayer, Tier } from "./types.ts";

export const ERAS: Record<EraKey, { start: number; end: number; label: string }> = {
  "90s": { start: 1990, end: 2000, label: "1990–2000" },
  "00s": { start: 2000, end: 2010, label: "2000–2010" },
  "10s": { start: 2010, end: 2100, label: "2010–היום" },
  all:   { start: 1990, end: 2100, label: "כל התקופות" },
};

export const isEra = (k: unknown): k is EraKey => typeof k === "string" && k in ERAS;

/** id = index + 1, kept stable so photo keys and stored matches keep matching. */
export function normalizePlayers(raw: readonly RawPlayer[]): Player[] {
  // Club fame = how many players in the roster passed through it. Good enough to
  // tell Barcelona from Molde, and it needs no hand-kept list.
  const fame = new Map<string, number>();
  for (const p of raw) for (const c of new Set(p.cl)) fame.set(c, (fame.get(c) ?? 0) + 1);
  const known = (clubs: readonly string[]) =>
    clubs.reduce((best, c) => ((fame.get(c) ?? 0) > (fame.get(best) ?? 0) ? c : best), clubs[0]);
  return raw.map((p, i) => ({
    id: i + 1,
    nameEn: p.e.trim(),
    nameHe: p.h.trim(),
    nationality: p.nat,
    position: p.pos,
    born: p.b,
    retired: p.r || null,
    careerStart: p.y ? p.y[0] : p.b + 18,
    careerEnd: p.y ? p.y[1] : p.r || null,
    shirtNum: p.num || null,
    fact: p.f,
    leagues: p.lg,
    clubs: p.cl,
    knownClub: known(p.cl),
    tier: (p.t ?? 2) as Tier,
  }));
}

/** Years of a career that must fall inside an era for the player to belong to it.
 *  Any overlap at all put 90s stars who retired in 2011 into the "modern" pool. */
export const MIN_ERA_YEARS = 5;

/**
 * A player belongs to an era if at least MIN_ERA_YEARS of his career fall in it
 * (or his whole career, if it was shorter than that). "all" takes everyone.
 * `year` is the current year, passed in so the function stays pure.
 */
export function inEra(p: Player, era: EraKey, year = new Date().getFullYear()): boolean {
  if (era === "all") return true;
  const e = ERAS[era] ?? ERAS.all;
  const careerEnd = Math.min(p.careerEnd ?? year, year);
  const overlap = Math.min(careerEnd, e.end) - Math.max(p.careerStart, e.start);
  const span = careerEnd - p.careerStart;
  return overlap >= Math.min(MIN_ERA_YEARS, span) && overlap >= 0;
}

export const playersInEra = (players: readonly Player[], era: EraKey, year = new Date().getFullYear()) =>
  players.filter((p) => inEra(p, era, year));
