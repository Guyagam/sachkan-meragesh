import type { Player } from "./types.ts";

export const normName = (s: string) =>
  String(s).toLowerCase().replace(/["'׳״`´\-.]/g, "").replace(/\s+/g, " ").trim();

export interface NameEntry { id: number; he: string; en: string }

/** The full list for autocomplete. Deliberately NOT filtered by era: an
 *  era-filtered list tells the player which candidates are possible. */
export const nameIndex = (players: readonly Player[]): NameEntry[] =>
  players.map((p) => ({ id: p.id, he: p.nameHe, en: p.nameEn }));

export function suggestNames(index: readonly NameEntry[], query: string, limit = 6): NameEntry[] {
  const q = normName(query);
  if (q.length < 2) return [];
  const starts: NameEntry[] = [], contains: NameEntry[] = [];
  for (const n of index) {
    const he = normName(n.he), en = normName(n.en);
    const words = `${he} ${en}`.split(" ");
    if (words.some((w) => w.startsWith(q)) || he.startsWith(q) || en.startsWith(q)) starts.push(n);
    else if (he.includes(q) || en.includes(q)) contains.push(n);
  }
  return [...starts, ...contains].slice(0, limit);
}
