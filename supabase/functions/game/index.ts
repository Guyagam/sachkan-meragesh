// Authoritative game server. One endpoint, JSON actions:
//   eras · names · start · hint · guess · giveup · next
// The browser never sees the roster (the answers). Every score, pot and clock
// reading is computed here with the shared engine (packages/engine).
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  CLASSIC_MIX, DAILY_MIX, ERAS, RoundError, buildClues, createRound, drawDeck, giveUp, isEra,
  matchTitle, nameIndex, nextCost, normName, normalizePlayers, perfectBonus, playersInEra,
  randomSeed, submitGuess, takeHint,
} from "../_shared/engine/index.ts";
import type { Player, RoundState } from "../_shared/engine/index.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SECRET = Deno.env.get("DAILY_SECRET") ?? SERVICE; // HMAC key for daily seeds
const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json" } });
class HttpError extends Error { constructor(public code: string, public status = 400) { super(code); } }

// ── roster (cached per instance) ────────────────────────────────────────
let roster: Player[] | null = null;
let photos = new Map<number, string | null>();
async function loadRoster(): Promise<Player[]> {
  if (roster) return roster;
  const { data, error } = await admin.from("players").select("*").order("id").limit(1000);
  if (error || !data?.length) throw new HttpError("roster_unavailable", 500);
  roster = normalizePlayers(data.map((p) => ({
    e: p.name_en, h: p.name_he, nat: p.nationality, pos: p.position, b: p.born, r: p.retired ?? 0,
    lg: p.leagues, cl: p.clubs, num: p.shirt_num ?? 0, f: p.fact, t: p.tier,
    y: [p.career_start, p.career_end] as [number, number | null],
  })));
  // normalizePlayers numbers by index; keep the real DB ids
  roster = roster.map((p, i) => ({ ...p, id: data[i].id }));
  photos = new Map(data.map((p) => [p.id, p.photo_url]));
  return roster;
}

// ── auth ────────────────────────────────────────────────────────────────
async function authUser(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, "");
  if (!token) throw new HttpError("unauthorized", 401);
  const { data, error } = await createClient(URL_, ANON).auth.getUser(token);
  const user = data?.user;
  if (error || !user) throw new HttpError("unauthorized", 401);
  if (!user.email_confirmed_at) throw new HttpError("email_not_confirmed", 403);
  const { data: prof } = await admin.from("profiles").select("banned_at").eq("id", user.id).maybeSingle();
  if (!prof) throw new HttpError("no_profile", 403);
  if (prof.banned_at) throw new HttpError("banned", 403);
  return user;
}

// ── helpers ─────────────────────────────────────────────────────────────
const MODES = {
  classic: { mix: CLASSIC_MIX, order: "shuffled" as const },
  daily: { mix: DAILY_MIX, order: "ascending" as const },
};
type Mode = keyof typeof MODES;

async function dailySeed(date: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`daily:${date}`));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

// deno-lint-ignore no-explicit-any
const deckOf = (all: Player[], m: any) =>
  drawDeck(all, { seed: m.seed, era: m.era, mix: MODES[m.mode as Mode].mix, order: MODES[m.mode as Mode].order });

// deno-lint-ignore no-explicit-any
const stateOf = (r: any): RoundState => ({
  playerId: r.player_id, clueIdx: r.clues_shown, pot: r.pot, guessed: r.guessed ?? [],
  shownAt: Date.parse(r.shown_at), endedAt: r.finished_at ? Date.parse(r.finished_at) : null,
  outcome: r.outcome, score: r.score,
});

async function saveRound(id: string, s: RoundState) {
  const { data, error } = await admin.from("rounds").update({
    clues_shown: s.clueIdx, pot: s.pot, guessed: s.guessed, outcome: s.outcome, score: s.score,
    finished_at: s.endedAt ? new Date(s.endedAt).toISOString() : null,
  }).eq("id", id).is("outcome", null).select("id");
  if (error || !data?.length) throw new HttpError("round_closed", 409);
}

const reveal = (p: Player) => ({ ...p, photoUrl: photos.get(p.id) ?? null });

// deno-lint-ignore no-explicit-any
function roundView(match: any, round: any, deck: Player[]) {
  const player = deck[round.idx];
  const clues = buildClues(player, new Date().getFullYear());
  const s = stateOf(round);
  return {
    matchId: match.id, roundId: round.id, idx: round.idx, total: deck.length, mode: match.mode, era: match.era,
    pot: s.pot, clues: clues.slice(0, s.clueIdx), totalClues: clues.length, nextCost: nextCost(s, clues),
  };
}

async function newRoundRow(matchId: string, idx: number, player: Player) {
  const { data, error } = await admin.from("rounds")
    .insert({ match_id: matchId, idx, player_id: player.id }).select("*").single();
  if (error) throw new HttpError("db_error", 500);
  return data;
}

// deno-lint-ignore no-explicit-any
async function ownedRound(userId: string, roundId: unknown): Promise<{ round: any; match: any }> {
  if (typeof roundId !== "string") throw new HttpError("bad_request");
  const { data } = await admin.from("rounds").select("*, matches!inner(*)").eq("id", roundId).maybeSingle();
  if (!data || data.matches.user_id !== userId) throw new HttpError("not_found", 404);
  if (data.matches.status !== "active") throw new HttpError("match_closed", 409);
  const { matches: match, ...round } = data;
  return { round, match };
}

// Moves a match forward: the open card if there is one, else the next card,
// else the final whistle. `requireClosed` makes an open card an error ("next" action).
// deno-lint-ignore no-explicit-any
async function advance(match: any, all: Player[], requireClosed = false) {
  const userId = match.user_id;
  const { data: rounds } = await admin.from("rounds").select("*").eq("match_id", match.id).order("idx");
  const deck = deckOf(all, match);
  if (!rounds!.length) return roundView(match, await newRoundRow(match.id, 0, deck[0]), deck);
  const last = rounds![rounds!.length - 1];
  if (!last.outcome) {
    if (requireClosed) throw new HttpError("round_open", 409);
    return roundView(match, last, deck);
  }
  if (rounds!.length < deck.length) return roundView(match, await newRoundRow(match.id, rounds!.length, deck[rounds!.length]), deck);

  // final whistle: totals are computed here, never sent by the client
  const cards = rounds!.map((r) => ({ id: r.player_id, nameHe: all.find((x) => x.id === r.player_id)!.nameHe, pts: r.pot, score: r.score, won: r.outcome === "won" }));
  const total = cards.reduce((a, c) => a + c.score, 0) + perfectBonus(cards);
  const { data: closed } = await admin.from("matches").update({
    status: "finished", score: total, cards_won: cards.filter((c) => c.won).length, finished_at: new Date().toISOString(),
  }).eq("id", match.id).eq("status", "active").select("id");
  if (closed?.length) { // count season points once, even if "next" is called twice
    const season = israelDate().slice(0, 7) + "-01";
    const { data: sp } = await admin.from("season_points").select("points").eq("season", season).eq("user_id", userId).maybeSingle();
    await admin.from("season_points").upsert({ season, user_id: userId, points: (sp?.points ?? 0) + total });
  }
  return { finished: true, total, bonus: perfectBonus(cards), title: matchTitle(total, cards.length), cards, mode: match.mode };
}

// ── actions ─────────────────────────────────────────────────────────────
// deno-lint-ignore no-explicit-any
// Daily challenge rolls over at midnight Israel time (handles DST).
const israelDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());

async function handle(action: string, body: any, userId: string | null) {
  const all = await loadRoster();

  if (action === "eras")
    return Object.entries(ERAS).map(([key, e]) => ({ key, label: e.label, count: playersInEra(all, key as never).length }));
  if (action === "names") return nameIndex(all);
  if (!userId) throw new HttpError("unauthorized", 401);

  if (action === "start") {
    const mode: Mode = body.mode === "daily" ? "daily" : "classic";
    const era = mode === "daily" ? "all" : isEra(body.era) ? body.era : "all";
    const date = israelDate();
    if (mode === "daily") { // one daily per day: resume an unfinished one, refuse a finished one
      const { data: ex } = await admin.from("matches").select("*").eq("user_id", userId).eq("mode", "daily").eq("daily_date", date).maybeSingle();
      if (ex) {
        if (ex.status === "active") return await advance(ex, all);
        throw new HttpError("already_played_today", 409);
      }
    }
    await admin.from("matches").update({ status: "abandoned", finished_at: new Date().toISOString() })
      .eq("user_id", userId).eq("status", "active");
    const seed = mode === "daily" ? await dailySeed(date) : randomSeed();
    const { data: match, error } = await admin.from("matches")
      .insert({ user_id: userId, mode, era, seed, daily_date: mode === "daily" ? date : null })
      .select("*").single();
    if (error) throw new HttpError(error.code === "23505" ? "already_played_today" : "db_error", error.code === "23505" ? 409 : 500);
    const deck = deckOf(all, match);
    return roundView(match, await newRoundRow(match.id, 0, deck[0]), deck);
  }

  if (action === "hint") {
    const { round, match } = await ownedRound(userId, body.roundId);
    const deck = deckOf(all, match), p = deck[round.idx];
    const clues = buildClues(p, new Date().getFullYear());
    try {
      const h = takeHint(stateOf(round), clues);
      await saveRound(round.id, h.state);
      return { pot: h.state.pot, clue: h.clue, cost: h.cost, nextCost: h.nextCost, exhausted: h.exhausted };
    } catch (e) {
      if (e instanceof RoundError) return { pot: round.pot, clue: null, exhausted: true, nextCost: null };
      throw e;
    }
  }

  if (action === "guess") {
    const { round, match } = await ownedRound(userId, body.roundId);
    const p = deckOf(all, match)[round.idx];
    const g = Number.isInteger(body.guessId) ? all.find((x) => x.id === body.guessId)
      : all.find((x) => typeof body.name === "string" && (normName(x.nameHe) === normName(body.name) || normName(x.nameEn) === normName(body.name)));
    if (!g) throw new HttpError("invalid_guess");
    const now = Date.now();
    const res = submitGuess(stateOf(round), p, g.id, now);
    await saveRound(round.id, res.state);
    await admin.from("guesses").insert({ round_id: round.id, player_id: g.id, correct: res.correct, ms_since_shown: now - Date.parse(round.shown_at) });
    if (res.correct) return { correct: true, pot: res.state.pot, score: res.score, player: reveal(p) };
    return { correct: false, pot: res.state.pot, penalty: res.penalty, guessedName: g.nameHe, gameOver: res.gameOver, player: res.gameOver ? reveal(p) : undefined };
  }

  if (action === "giveup") {
    const { round, match } = await ownedRound(userId, body.roundId);
    const p = deckOf(all, match)[round.idx];
    await saveRound(round.id, giveUp(stateOf(round), Date.now()));
    return { player: reveal(p) };
  }

  if (action === "next") {
    if (typeof body.matchId !== "string") throw new HttpError("bad_request");
    const { data: match } = await admin.from("matches").select("*").eq("id", body.matchId).eq("user_id", userId).maybeSingle();
    if (!match || match.status !== "active") throw new HttpError("not_found", 404);
    return await advance(match, all, true);
  }

  throw new HttpError("unknown_action");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    const user = ["eras", "names"].includes(action) ? null : await authUser(req);
    return json(await handle(action, body, user?.id ?? null));
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    console.error(e);
    return json({ error: "server_error" }, 500);
  }
});
