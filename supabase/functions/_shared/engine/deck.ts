import type { EraKey, Player, Tier } from "./types.ts";
import { playersInEra } from "./players.ts";
import { createRng, shuffle } from "./rng.ts";

export type TierMix = Record<Tier, number>;
/** Classic: 10 cards, same expected difficulty every match (PRODUCT_SPEC §3.3). */
export const CLASSIC_MIX: TierMix = { 1: 3, 2: 4, 3: 3 };
/** Daily: 5 cards, easiest first (PRODUCT_SPEC §3.2). */
export const DAILY_MIX: TierMix = { 1: 2, 2: 2, 3: 1 };

export interface DeckOptions {
  seed: string;
  era: EraKey;
  mix: TierMix;
  exclude?: readonly number[];          // e.g. players this user saw recently
  order?: "shuffled" | "ascending";     // ascending = tier 1 first
}

/**
 * Stratified draw: take mix[t] players of each tier. If a tier runs short in
 * this era, the gap is filled from the nearest tier so a deck is never short.
 * Exclusions are dropped only if they would leave too few players.
 */
export function drawDeck(all: readonly Player[], o: DeckOptions): Player[] {
  const rng = createRng(o.seed);
  const size = o.mix[1] + o.mix[2] + o.mix[3];
  const era = playersInEra(all, o.era);
  const ex = new Set(o.exclude ?? []);
  const pool = era.filter((p) => !ex.has(p.id)).length >= size ? era.filter((p) => !ex.has(p.id)) : era;

  const byTier: Record<Tier, Player[]> = { 1: [], 2: [], 3: [] };
  for (const p of shuffle(pool, rng)) byTier[p.tier].push(p);

  const picked: Player[] = [];
  const take = (t: Tier, n: number) => { const got = byTier[t].splice(0, n); picked.push(...got); return n - got.length; };
  const NEAR: Record<Tier, Tier[]> = { 1: [2, 3], 2: [1, 3], 3: [2, 1] };
  for (const t of [1, 2, 3] as Tier[]) {
    let missing = take(t, o.mix[t]);
    for (const alt of NEAR[t]) if (missing > 0) missing = take(alt, missing);
  }
  if (o.order === "ascending") return picked.slice().sort((a, b) => a.tier - b.tier);
  return shuffle(picked, rng);
}
