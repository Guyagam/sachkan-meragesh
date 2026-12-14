import type { Clue, Player, RoundState } from "./types.ts";
import { costAt } from "./clues.ts";
import { HINT_POT_FLOOR, START_POT, WRONG_GUESS_COST, cardScore } from "./scoring.ts";

// One card as a pure state machine. Every function returns a NEW state; the
// caller (server, or the local adapter) stores it. Time always comes in as a
// parameter — on the server that is the server clock.

export class RoundError extends Error {
  constructor(public code: "round_closed" | "no_more_clues" | "invalid_guess") { super(code); }
}

export function createRound(player: Player, now: number): RoundState {
  return {
    playerId: player.id, clueIdx: 1, pot: START_POT, guessed: [],
    shownAt: now, endedAt: null, outcome: null, score: 0,
  };
}

export const visibleClues = (s: RoundState, clues: readonly Clue[]) => clues.slice(0, s.clueIdx);
export const nextCost = (s: RoundState, clues: readonly Clue[]) =>
  s.clueIdx < clues.length ? costAt(s.clueIdx) : null;

export function takeHint(s: RoundState, clues: readonly Clue[]) {
  if (s.outcome) throw new RoundError("round_closed");
  if (s.clueIdx >= clues.length) throw new RoundError("no_more_clues");
  const cost = costAt(s.clueIdx);
  const state: RoundState = { ...s, clueIdx: s.clueIdx + 1, pot: Math.max(HINT_POT_FLOOR, s.pot - cost) };
  // a hint never pushes the pot up (if wrong guesses already took it below the floor)
  state.pot = Math.min(state.pot, s.pot);
  return { state, clue: clues[s.clueIdx], cost, nextCost: nextCost(state, clues), exhausted: state.clueIdx >= clues.length };
}

/**
 * `answer` is the round's player; `guessId` the player id the user picked.
 * A wrong guess costs 10 once per distinct player; the card is lost at pot 0.
 */
export function submitGuess(s: RoundState, answer: Player, guessId: number, now: number) {
  if (s.outcome) throw new RoundError("round_closed");
  if (!Number.isInteger(guessId) || guessId <= 0) throw new RoundError("invalid_guess");
  if (guessId === answer.id) {
    const score = cardScore(s.pot, now - s.shownAt, answer.tier);
    const state: RoundState = { ...s, outcome: "won", endedAt: now, score };
    return { state, correct: true as const, score };
  }
  const repeat = s.guessed.includes(guessId);
  const pot = repeat ? s.pot : Math.max(0, s.pot - WRONG_GUESS_COST);
  const lost = pot <= 0;
  const state: RoundState = {
    ...s, pot,
    guessed: repeat ? s.guessed : [...s.guessed, guessId],
    outcome: lost ? "lost" : null, endedAt: lost ? now : null,
  };
  return { state, correct: false as const, penalty: s.pot - pot, gameOver: lost };
}

export function giveUp(s: RoundState, now: number): RoundState {
  if (s.outcome) throw new RoundError("round_closed");
  return { ...s, pot: 0, outcome: "gave_up", endedAt: now };
}
