import { RANKS, SUITS, type Card } from "./cards";
import type { ShoeState } from "./shoe";

/**
 * Draw one card at random from what is actually left in the shoe.
 *
 * Weighted by remainingByRank rather than by a shuffled array, so the draw
 * respects every card already observed. That matters for a trainer: as the shoe
 * depletes, the hands it deals drift the same way a real shoe does, and the
 * count the learner is tracking stays honest.
 *
 * The suit is chosen at random and is cosmetic. The engine tracks ranks only,
 * because suit affects neither the Hi-Lo count nor any strategy decision.
 *
 * Returns null when the shoe is empty.
 */
export function drawCard(state: ShoeState, rng: () => number = Math.random): Card | null {
  if (state.cardsRemaining <= 0) return null;

  let roll = Math.floor(rng() * state.cardsRemaining);
  for (const rank of RANKS) {
    const left = state.remainingByRank[rank];
    if (roll < left) {
      return { rank, suit: SUITS[Math.floor(rng() * SUITS.length)] };
    }
    roll -= left;
  }

  // Only reachable through float rounding at the very tail of the shoe.
  const last = RANKS.find((r) => state.remainingByRank[r] > 0);
  return last ? { rank: last, suit: SUITS[0] } : null;
}
