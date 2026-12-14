import type { Clue, Player } from "./types.ts";

/** Price of the clue at index i (clue 0 is free). Floors at the last entry. */
export const COSTS = [0, 8, 8, 10, 10, 12, 12, 15, 15] as const;
export const costAt = (idx: number) => COSTS[Math.min(idx, COSTS.length - 1)];

// Continent by nationality: direction for the free opener without naming the
// country. Israel and Australia are left out on purpose, since naming their
// region would basically name the nationality.
const REGION: Record<string, string> = {
  "ארגנטינה": "דרום אמריקה", "ברזיל": "דרום אמריקה", "אורוגוואי": "דרום אמריקה",
  "קולומביה": "דרום אמריקה", "צ'ילה": "דרום אמריקה", "פרו": "דרום אמריקה",
  "יפן": "אסיה", "דרום קוריאה": "אסיה",
  "ארצות הברית": "צפון אמריקה", "מקסיקו": "צפון אמריקה", "קוסטה ריקה": "צפון אמריקה",
  "קנדה": "צפון אמריקה", "טרינידד וטובגו": "צפון אמריקה",
  "חוף השנהב": "אפריקה", "קמרון": "אפריקה", "גאנה": "אפריקה", "ניגריה": "אפריקה",
  "סנגל": "אפריקה", "מצרים": "אפריקה", "גבון": "אפריקה", "אלג'יריה": "אפריקה",
  "טוגו": "אפריקה", "ליבריה": "אפריקה", "מרוקו": "אפריקה", "דרום אפריקה": "אפריקה",
  "מאלי": "אפריקה", "גינאה": "אפריקה",
};
const NO_REGION = new Set(["ישראל", "אוסטרליה"]);
export const regionOf = (nat: string): string | null =>
  REGION[nat] ?? (NO_REGION.has(nat) ? null : "אירופה");

export function peakDecade(p: Player, year: number): string {
  const mid = (p.careerStart + (p.careerEnd ?? year)) / 2;
  if (mid < 2000) return "שנות ה-90";
  if (mid < 2010) return "שנות ה-2000";
  if (mid < 2020) return "שנות ה-2010";
  return "שנות ה-2020";
}

/**
 * The clue funnel, general → specific (see GAME_DESIGN.md):
 * opener (free: role, region, known club) · leagues · nationality · career years · age · other clubs
 * · shirt · fact · first letter. `year` is the current year, passed in so the
 * function stays pure and testable.
 */
export function buildClues(p: Player, year: number): Clue[] {
  const age = (p.retired ?? year) - p.born;
  const region = regionOf(p.nationality);
  const opener = [
    `${p.position}${region ? ` מ${region}` : ""}`,
    `שיחק ב${p.knownClub}`,
    `שיא הקריירה ב${peakDecade(p, year)}`,
    p.retired ? "פרש" : "עדיין פעיל",
  ].join(" · ");
  const words = p.nameHe.split(" ").filter(Boolean);
  const others = p.clubs.filter((x) => x !== p.knownClub);
  const c: Clue[] = [
    { k: "תפקיד", v: opener },
    { k: "ליגות", v: p.leagues.join(" · ") },
    { k: "לאום", v: p.nationality },
    { k: "תקופה", v: p.careerEnd ? `שיחק בין ${p.careerStart} ל-${p.careerEnd}` : `משחק מאז ${p.careerStart}` },
    { k: "גיל", v: `יליד ${p.born}${p.retired ? `, פרש בגיל ${age} בערך` : `, בן ${age} בערך`}` },
  ];
  if (others.length) c.push({ k: "קבוצה", v: others[0] });
  if (others.length > 1) c.push({ k: "ועוד קבוצה", v: others[1] });
  if (p.shirtNum) c.push({ k: "מס' חולצה", v: String(p.shirtNum) });
  c.push({ k: "עובדה", v: p.fact });
  c.push({
    k: "אות פותחת",
    v: words.length > 1
      ? `שם המשפחה מתחיל ב-"${words[words.length - 1][0]}"`
      : `השם מתחיל ב-"${words[0][0]}"`,
  });
  return c;
}
