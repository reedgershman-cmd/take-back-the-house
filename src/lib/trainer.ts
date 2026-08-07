/**
 * Trainer session scoring: pure, server-safe, no React.
 *
 * Records one {@link Attempt} per decision the learner guesses at, then
 * derives accuracy, streaks, and a per-hand-family breakdown from that log.
 * Every function is pure; {@link record} returns a new session.
 */

import type { Card, PlayAction } from "@/lib/engine";
import { evaluate } from "@/lib/engine";

/** One guessed decision, with the engine's answer alongside it. */
export interface Attempt {
  handNumber: number;
  player: Card[];
  dealerUp: Card;
  trueCount: number;
  chosen: PlayAction;
  correct: PlayAction;
  wasCorrect: boolean;
  /** True when the engine's answer came from an Illustrious 18 index play. */
  usedDeviation: boolean;
  handLabel: string;
}

export interface TrainerSession {
  attempts: Attempt[];
  startedAt: number;
}

/** The hand families the breakdown reports on. */
export type HandFamily = "hard" | "soft" | "pairs";

/** Right-answers over total-answers for one slice of the session. */
export interface Tally {
  right: number;
  total: number;
}

export interface Breakdown {
  hard: Tally;
  soft: Tally;
  pairs: Tally;
  deviations: Tally;
}

/** A fresh, empty session stamped with the current time. */
export function newSession(): TrainerSession {
  return { attempts: [], startedAt: Date.now() };
}

/** Append an attempt. Pure: returns a new session, never mutates `s`. */
export function record(s: TrainerSession, a: Attempt): TrainerSession {
  return { ...s, attempts: [...s.attempts, a] };
}

/** Fraction of attempts answered correctly, 0..1. Zero when nothing has been attempted. */
export function accuracy(s: TrainerSession): number {
  if (s.attempts.length === 0) return 0;
  const right = s.attempts.reduce((n, a) => n + (a.wasCorrect ? 1 : 0), 0);
  return right / s.attempts.length;
}

/** How many correct answers in a row end the session right now. */
export function currentStreak(s: TrainerSession): number {
  let streak = 0;
  for (let i = s.attempts.length - 1; i >= 0; i -= 1) {
    if (!s.attempts[i].wasCorrect) break;
    streak += 1;
  }
  return streak;
}

/** The longest run of correct answers anywhere in the session. */
export function bestStreak(s: TrainerSession): number {
  let best = 0;
  let run = 0;
  for (const a of s.attempts) {
    run = a.wasCorrect ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}

/**
 * Which family a player hand belongs to: a two-card pair, else a soft hand
 * (ace still live at 11), else hard.
 */
export function classify(player: Card[]): HandFamily {
  const hand = evaluate(player);
  if (hand.isPair) return "pairs";
  if (hand.soft) return "soft";
  return "hard";
}

/**
 * Right/total per hand family, plus a deviations row counting only the
 * attempts whose correct answer was an index play. The deviations row
 * overlaps the family rows on purpose: it measures count-awareness, not a
 * fourth kind of hand.
 */
export function breakdown(s: TrainerSession): Breakdown {
  const out: Breakdown = {
    hard: { right: 0, total: 0 },
    soft: { right: 0, total: 0 },
    pairs: { right: 0, total: 0 },
    deviations: { right: 0, total: 0 },
  };

  for (const a of s.attempts) {
    const family = classify(a.player);
    out[family].total += 1;
    if (a.wasCorrect) out[family].right += 1;

    if (a.usedDeviation) {
      out.deviations.total += 1;
      if (a.wasCorrect) out.deviations.right += 1;
    }
  }

  return out;
}

/** Plain-language grade for an accuracy in 0..1. */
export function grade(acc: number): string {
  if (acc >= 0.95) return "Dealer-proof";
  if (acc >= 0.85) return "Solid";
  if (acc >= 0.7) return "Leaking EV";
  return "House food";
}
