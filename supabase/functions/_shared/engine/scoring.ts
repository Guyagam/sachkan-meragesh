import type { Tier } from "./types.ts";

// Scoring v2 — docs/PRODUCT_SPEC.md §5. Everything here is computed on the
// server in ranked play; the client never sends a score or a time.

export const START_POT = 100;
export const WRONG_GUESS_COST = 10;
export const HINT_POT_FLOOR = 10;   // hints alone can't push the pot below this

export const TIER_MULT: Record<Tier, number> = { 1: 1.0, 2: 1.15, 3: 1.3 };
export const SPEED_MAX = 20;          // points
export const SPEED_WINDOW_MS = 60_000; // bonus fades to 0 over this
export const PERFECT_BONUS = 50;      // every card in the match identified

export function speedBonus(elapsedMs: number): number {
  const ms = Math.max(0, elapsedMs);
  return Math.round(SPEED_MAX * Math.max(0, 1 - ms / SPEED_WINDOW_MS));
}

/** round((pot + speed) × tier multiplier) */
export function cardScore(pot: number, elapsedMs: number, tier: Tier): number {
  return Math.round((pot + speedBonus(elapsedMs)) * TIER_MULT[tier]);
}

export function perfectBonus(cards: readonly { won: boolean }[]): number {
  return cards.length > 0 && cards.every((c) => c.won) ? PERFECT_BONUS : 0;
}

export type CardColor = "gold" | "silver" | "bronze" | "lost";
/** Card finish by the base pot it was won with (not the boosted score). */
export function cardColor(won: boolean, pot: number): CardColor {
  if (!won) return "lost";
  return pot >= 70 ? "gold" : pot >= 40 ? "silver" : "bronze";
}

const TITLES: [number, string][] = [
  [0.85, "אגדה"], [0.65, "כוכב"], [0.45, "שחקן הרכב"], [0.25, "שחקן רוטציה"], [0, "ספסל"],
];
/** Match title by points per card, so 5-card and 10-card matches share one scale. */
export function matchTitle(total: number, cards: number): string {
  const ratio = cards > 0 ? total / (cards * 100) : 0;
  return TITLES.find(([min]) => ratio >= min)![1];
}
