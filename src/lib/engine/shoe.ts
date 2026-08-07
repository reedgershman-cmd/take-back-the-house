/** Shoe tracking: running/true count, penetration, and remaining-card density. */

import type { Card, Rank } from "./cards";
import { RANKS, hiLo, isTen } from "./cards";

export const DEFAULT_DECKS = 6;

const CARDS_PER_RANK_PER_DECK = 4; // one per suit
const MIN_DECKS_FOR_TRUE_COUNT = 0.25; // floor so true count never divides by zero or explodes

export interface ShoeState {
  decks: number;
  seen: Card[];
  /** Hi-Lo running count. */
  running: number;
  cardsSeen: number;
  /** decks * 52 */
  cardsTotal: number;
  cardsRemaining: number;
  /** cardsRemaining / 52, floored at 0.25 for the true-count divide. */
  decksRemaining: number;
  /** running / decksRemaining, rounded to 2dp. */
  trueCount: number;
  /** Fraction of the shoe dealt, 0..1. */
  penetration: number;
  /** How many of each rank are left in the shoe. */
  remainingByRank: Record<Rank, number>;
}

function freshRemainingByRank(decks: number): Record<Rank, number> {
  const perRank = CARDS_PER_RANK_PER_DECK * decks;
  return {
    A: perRank,
    "2": perRank,
    "3": perRank,
    "4": perRank,
    "5": perRank,
    "6": perRank,
    "7": perRank,
    "8": perRank,
    "9": perRank,
    "10": perRank,
    J: perRank,
    Q: perRank,
    K: perRank,
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Derive a full ShoeState from just the deck count and the cards observed
 * so far. Every derived field (running count, remaining-by-rank, true
 * count, penetration) is recomputed from `seen`, so there is a single
 * source of truth and no possibility of incremental bookkeeping drifting
 * out of sync.
 */
function buildState(decks: number, seen: Card[]): ShoeState {
  const cardsTotal = decks * 52;
  const cardsSeen = seen.length;
  const cardsRemaining = cardsTotal - cardsSeen;
  const decksRemaining = Math.max(MIN_DECKS_FOR_TRUE_COUNT, cardsRemaining / 52);

  const remainingByRank = freshRemainingByRank(decks);
  let running = 0;
  for (const card of seen) {
    running += hiLo(card.rank);
    // Clamp at 0: a real deck can be miscounted by the operator, and this
    // keeps remainingByRank meaningful (never negative) even then.
    remainingByRank[card.rank] = Math.max(0, remainingByRank[card.rank] - 1);
  }

  return {
    decks,
    seen,
    running,
    cardsSeen,
    cardsTotal,
    cardsRemaining,
    decksRemaining,
    trueCount: round2(running / decksRemaining),
    penetration: cardsTotal > 0 ? cardsSeen / cardsTotal : 0,
    remainingByRank,
  };
}

/** Fresh shoe with nothing dealt yet. */
export function createShoe(decks: number = DEFAULT_DECKS): ShoeState {
  return buildState(decks, []);
}

/** Record one more card as dealt. Pure: returns a new state, never mutates `state`. */
export function observe(state: ShoeState, card: Card): ShoeState {
  return buildState(state.decks, [...state.seen, card]);
}

/** Record several cards as dealt, in order. Pure, same guarantees as observe. */
export function observeMany(state: ShoeState, cards: Card[]): ShoeState {
  if (cards.length === 0) return state;
  return buildState(state.decks, [...state.seen, ...cards]);
}

/** Remove the most recently observed card, restoring the exact prior state. */
export function undo(state: ShoeState): ShoeState {
  if (state.seen.length === 0) return state;
  return buildState(state.decks, state.seen.slice(0, -1));
}

/** Reshuffle: back to a fresh shoe with the same deck count. */
export function resetShoe(state: ShoeState): ShoeState {
  return buildState(state.decks, []);
}

/** True when no copies of that rank remain in the shoe. */
export function isExhausted(state: ShoeState, rank: Rank): boolean {
  return state.remainingByRank[rank] === 0;
}

/** Fraction of the remaining cards worth ten points (10/J/Q/K). */
export function tenDensity(state: ShoeState): number {
  if (state.cardsRemaining <= 0) return 0;
  const tens = RANKS.filter(isTen).reduce((sum, rank) => sum + state.remainingByRank[rank], 0);
  return tens / state.cardsRemaining;
}

/** Fraction of the remaining cards that are aces. */
export function aceDensity(state: ShoeState): number {
  if (state.cardsRemaining <= 0) return 0;
  return state.remainingByRank.A / state.cardsRemaining;
}
