/** Hand evaluation: totals, softness, busts, naturals, and pairs. */

import type { Card, Rank } from "./cards";
import { rankValue } from "./cards";

export interface HandValue {
  /** Best total <= 21 when possible; otherwise the minimum bust total. */
  total: number;
  /** True when an ace is still counted as 11 in the total above. */
  soft: boolean;
  /** True when even the hard total (all aces as 1) exceeds 21. */
  busted: boolean;
  /** True only for a natural: exactly 2 cards totalling 21. */
  blackjack: boolean;
  /** The shared rank when the hand is exactly 2 cards of the same rank, else null. */
  pairRank: Rank | null;
  /** True when the hand is exactly 2 cards of equal rank value (ten-cards count as a pair). */
  isPair: boolean;
}

// Display names for pairRank labels; plain concatenation with "s" reads
// correctly for every entry (Ace -> Aces, 8 -> 8s, King -> Kings).
const RANK_NAMES: Record<Rank, string> = {
  A: "Ace",
  "2": "2",
  "3": "3",
  "4": "4",
  "5": "5",
  "6": "6",
  "7": "7",
  "8": "8",
  "9": "9",
  "10": "10",
  J: "Jack",
  Q: "Queen",
  K: "King",
};

/**
 * Evaluate a hand: sums ranks with every ace worth 11, then demotes aces to
 * 1 one at a time while the total is still over 21 and an ace remains to
 * demote. This yields the best legal total and correctly reports softness
 * (an ace is still live at 11) and bust (no ace left to save the hand).
 */
export function evaluate(cards: Card[]): HandValue {
  let total = 0;
  let liveAces = 0;
  for (const card of cards) {
    if (card.rank === "A") liveAces += 1;
    total += rankValue(card.rank);
  }
  while (total > 21 && liveAces > 0) {
    total -= 10;
    liveAces -= 1;
  }

  const isPair = cards.length === 2 && rankValue(cards[0].rank) === rankValue(cards[1].rank);
  const pairRank = cards.length === 2 && cards[0].rank === cards[1].rank ? cards[0].rank : null;

  return {
    total,
    soft: liveAces > 0,
    busted: total > 21,
    blackjack: cards.length === 2 && total === 21,
    pairRank,
    isPair,
  };
}

/** Human-readable summary, e.g. "Soft 18", "Hard 16", "Pair of 8s", "Blackjack". */
export function describeHand(cards: Card[]): string {
  const hand = evaluate(cards);
  if (hand.blackjack) return "Blackjack";
  if (hand.pairRank) return `Pair of ${RANK_NAMES[hand.pairRank]}s`;
  if (hand.busted) return `Bust ${hand.total}`;
  return `${hand.soft ? "Soft" : "Hard"} ${hand.total}`;
}
