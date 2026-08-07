/**
 * Illustrious 18 count-based deviations from basic strategy.
 *
 * The Illustrious 18 (Don Schlesinger, "Blackjack Attack") is the standard
 * set of index plays that return the most value per hour of study for a
 * Hi-Lo counter. Each entry below is a single index play: a hand, a dealer
 * upcard, a true-count threshold, a direction, and the action to take once
 * the threshold is crossed. Indices are quoted for a 6-deck, S17, DAS,
 * late-surrender game, matching src/lib/engine/strategy.ts.
 *
 * Direction matters as much as the number:
 *  - "atOrAbove": the deviation play is better once the count rises to the
 *    index or past it (the large majority of the list: insurance, 16 vs 10,
 *    doubling totals that get stronger as tens pile up, and so on).
 *  - "below": the deviation play is better once the count falls below the
 *    index (the five "stiff hand, rich in small cards" plays: 13v2, 12v4,
 *    12v5, 12v6, 13v3). Basic strategy already stands on these hands; a
 *    deck full of low cards makes hitting safe again, so the play flips to
 *    hit only once the count drops far enough below the index.
 */

import type { Card } from "./cards";
import { rankValue } from "./cards";
import { evaluate, type HandValue } from "./hand";
import type { PlayAction, PlayContext } from "./strategy";

/**
 * One Illustrious 18 index play.
 *
 * `playerTotal` means different things per `playerKind`: for "hard"/"soft"
 * it is the hand total (16, 11, ...); for "pair" it is the per-card rank
 * value used for splitting (10 for a pair of tens, 11 for a pair of aces);
 * for "insurance" it is unused (insurance is a side bet, not a hand total).
 *
 * `action`/`basis` are likewise unused (fixed to "stand") on the insurance
 * entry, since insurance is not a member of `PlayAction`; use
 * {@link insuranceCall} for the insurance decision itself.
 */
export interface IndexPlay {
  /** Short machine key, e.g. "16v10". */
  id: string;
  /** Human-readable hand vs dealer label, e.g. "16 vs 10". */
  label: string;
  /** Hand total for hard/soft, or per-card rank value for pairs. Unused for insurance. */
  playerTotal: number;
  /** What kind of hand this play matches. */
  playerKind: "hard" | "soft" | "pair" | "insurance";
  /** Dealer upcard value: 2-10, or 11 for an ace. */
  dealerUp: number;
  /** True-count threshold that triggers the deviation. */
  index: number;
  /** Whether the deviation fires at/above the index, or below it. */
  direction: "atOrAbove" | "below";
  /** The action to take once the deviation fires. */
  action: PlayAction;
  /** What basic strategy alone says for this hand, for the trainer's explanation text. */
  basis: PlayAction;
  /** One-sentence human explanation, shown in the trainer UI. */
  note: string;
}

/** True count at or above which basic strategy's "never take insurance" flips to "take it". */
const INSURANCE_INDEX = 3;

/**
 * The standard Illustrious 18, in Schlesinger's rough order of value. This
 * is the complete deviation set implemented by {@link findDeviation}; there
 * are no additional plays hiding elsewhere.
 */
export const ILLUSTRIOUS_18: readonly IndexPlay[] = [
  {
    id: "insurance",
    label: "Insurance",
    playerTotal: 0,
    playerKind: "insurance",
    dealerUp: 11,
    index: INSURANCE_INDEX,
    direction: "atOrAbove",
    action: "stand",
    basis: "stand",
    note: "Take insurance once the true count reaches 3 or higher; basic strategy otherwise never takes it.",
  },
  {
    id: "16v10",
    label: "16 vs 10",
    playerTotal: 16,
    playerKind: "hard",
    dealerUp: 10,
    index: 0,
    direction: "atOrAbove",
    action: "stand",
    basis: "hit",
    note: "Stand on hard 16 once the count is neutral or positive, instead of hitting.",
  },
  {
    id: "15v10",
    label: "15 vs 10",
    playerTotal: 15,
    playerKind: "hard",
    dealerUp: 10,
    index: 4,
    direction: "atOrAbove",
    action: "stand",
    basis: "hit",
    note: "Stand on hard 15 once the true count reaches 4 or higher, instead of hitting.",
  },
  {
    id: "TTv5",
    label: "10,10 vs 5",
    playerTotal: 10,
    playerKind: "pair",
    dealerUp: 5,
    index: 5,
    direction: "atOrAbove",
    action: "split",
    basis: "stand",
    note: "Split tens against a 5 once the true count reaches 5 or higher, instead of standing on 20.",
  },
  {
    id: "TTv6",
    label: "10,10 vs 6",
    playerTotal: 10,
    playerKind: "pair",
    dealerUp: 6,
    index: 4,
    direction: "atOrAbove",
    action: "split",
    basis: "stand",
    note: "Split tens against a 6 once the true count reaches 4 or higher, instead of standing on 20.",
  },
  {
    id: "10v10",
    label: "10 vs 10",
    playerTotal: 10,
    playerKind: "hard",
    dealerUp: 10,
    index: 4,
    direction: "atOrAbove",
    action: "double",
    basis: "hit",
    note: "Double hard 10 against a 10 once the true count reaches 4 or higher, instead of hitting.",
  },
  {
    id: "12v3",
    label: "12 vs 3",
    playerTotal: 12,
    playerKind: "hard",
    dealerUp: 3,
    index: 2,
    direction: "atOrAbove",
    action: "stand",
    basis: "hit",
    note: "Stand on hard 12 against a 3 once the true count reaches 2 or higher, instead of hitting.",
  },
  {
    id: "12v2",
    label: "12 vs 2",
    playerTotal: 12,
    playerKind: "hard",
    dealerUp: 2,
    index: 3,
    direction: "atOrAbove",
    action: "stand",
    basis: "hit",
    note: "Stand on hard 12 against a 2 once the true count reaches 3 or higher, instead of hitting.",
  },
  {
    id: "11vA",
    label: "11 vs A",
    playerTotal: 11,
    playerKind: "hard",
    dealerUp: 11,
    index: 1,
    direction: "atOrAbove",
    action: "double",
    basis: "hit",
    note: "Double hard 11 against an ace once the true count reaches 1 or higher, instead of hitting.",
  },
  {
    id: "9v2",
    label: "9 vs 2",
    playerTotal: 9,
    playerKind: "hard",
    dealerUp: 2,
    index: 1,
    direction: "atOrAbove",
    action: "double",
    basis: "hit",
    note: "Double hard 9 against a 2 once the true count reaches 1 or higher, instead of hitting.",
  },
  {
    id: "10vA",
    label: "10 vs A",
    playerTotal: 10,
    playerKind: "hard",
    dealerUp: 11,
    index: 4,
    direction: "atOrAbove",
    action: "double",
    basis: "hit",
    note: "Double hard 10 against an ace once the true count reaches 4 or higher, instead of hitting.",
  },
  {
    id: "9v7",
    label: "9 vs 7",
    playerTotal: 9,
    playerKind: "hard",
    dealerUp: 7,
    index: 3,
    direction: "atOrAbove",
    action: "double",
    basis: "hit",
    note: "Double hard 9 against a 7 once the true count reaches 3 or higher, instead of hitting.",
  },
  {
    id: "16v9",
    label: "16 vs 9",
    playerTotal: 16,
    playerKind: "hard",
    dealerUp: 9,
    index: 5,
    direction: "atOrAbove",
    action: "stand",
    basis: "hit",
    note: "Stand on hard 16 against a 9 once the true count reaches 5 or higher, instead of hitting.",
  },
  {
    id: "13v2",
    label: "13 vs 2",
    playerTotal: 13,
    playerKind: "hard",
    dealerUp: 2,
    index: -1,
    direction: "below",
    action: "hit",
    basis: "stand",
    note: "Hit hard 13 against a 2 once the true count drops below -1, instead of standing.",
  },
  {
    id: "12v4",
    label: "12 vs 4",
    playerTotal: 12,
    playerKind: "hard",
    dealerUp: 4,
    index: 0,
    direction: "below",
    action: "hit",
    basis: "stand",
    note: "Hit hard 12 against a 4 once the true count drops below 0, instead of standing.",
  },
  {
    id: "12v5",
    label: "12 vs 5",
    playerTotal: 12,
    playerKind: "hard",
    dealerUp: 5,
    index: -2,
    direction: "below",
    action: "hit",
    basis: "stand",
    note: "Hit hard 12 against a 5 once the true count drops below -2, instead of standing.",
  },
  {
    id: "12v6",
    label: "12 vs 6",
    playerTotal: 12,
    playerKind: "hard",
    dealerUp: 6,
    index: -1,
    direction: "below",
    action: "hit",
    basis: "stand",
    note: "Hit hard 12 against a 6 once the true count drops below -1, instead of standing.",
  },
  {
    id: "13v3",
    label: "13 vs 3",
    playerTotal: 13,
    playerKind: "hard",
    dealerUp: 3,
    index: -2,
    direction: "below",
    action: "hit",
    basis: "stand",
    note: "Hit hard 13 against a 3 once the true count drops below -2, instead of standing.",
  },
];

/** True when a play's threshold is crossed at the given true count. */
function fires(play: IndexPlay, trueCount: number): boolean {
  return play.direction === "atOrAbove" ? trueCount >= play.index : trueCount < play.index;
}

/**
 * True when `ctx`'s two-card pair is one basic strategy actually splits, so
 * it never reaches a hard-total decision at all and cannot be shadowed by a
 * hard-total Illustrious 18 play. Only three pair ranks ever coincide with
 * a hard-total index play here (5,5 = hard 10; 6,6 = hard 12; 8,8 = hard
 * 16; A,A = soft 12, kept for symmetry even though no soft play uses it).
 * 5,5 is never split under basic strategy (see strategy.ts), so it needs no
 * entry below and always falls through to the hard-10 index play (10 vs A,
 * 10 vs 10) exactly as a non-pair hard 10 would.
 *
 * This intentionally duplicates a sliver of the pair-splitting rules from
 * strategy.ts rather than importing `basicStrategy` as a value, so that
 * strategy.ts (which already depends on this module for `findDeviation`)
 * and this module do not form a runtime import cycle.
 */
function pairAlreadySplits(ctx: PlayContext, hand: HandValue, dealerValue: number): boolean {
  if (!hand.isPair || ctx.player.length !== 2) return false;
  const canSplit = ctx.canSplit ?? true; // hand.isPair && length === 2 both hold here
  if (!canSplit) return false;

  const value = rankValue(ctx.player[0].rank);
  if (value === 8 || value === 11) return true; // 8,8 and A,A always split
  if (value === 6) {
    // 6,6 splits vs 3-6 unconditionally; vs 2 only when DAS is offered.
    // DAS defaults to true, matching strategy.ts's DEFAULT_RULES.
    const dasOn = ctx.rules ? ctx.rules.doubleAfterSplit : true;
    return dealerValue === 2 ? dasOn : dealerValue >= 3 && dealerValue <= 6;
  }
  return false;
}

/** True when `play` matches the shape of the current hand (total, softness, pair-ness). */
function matchesHand(
  play: IndexPlay,
  cards: readonly Card[],
  hand: HandValue,
  alreadySplits: boolean,
): boolean {
  switch (play.playerKind) {
    case "hard":
      if (hand.soft || (hand.isPair && alreadySplits)) return false;
      return hand.total === play.playerTotal;
    case "soft":
      if (!hand.soft || (hand.isPair && alreadySplits)) return false;
      return hand.total === play.playerTotal;
    case "pair":
      return hand.isPair && cards.length === 2 && rankValue(cards[0].rank) === play.playerTotal;
    case "insurance":
      return false; // insurance is not a hand-play decision; see insuranceCall
  }
}

/**
 * Find the Illustrious 18 play that applies to the current hand, dealer
 * upcard, and true count, if any. Returns null when `ctx.trueCount` is not
 * a number, when no listed play matches this hand/dealer combination, or
 * when a matching play's threshold has not been crossed. Does not check
 * whether the resulting action is legal in context (for example, doubling
 * with more than two cards); callers such as `decide` in strategy.ts are
 * expected to gate on legality themselves.
 */
export function findDeviation(ctx: PlayContext): IndexPlay | null {
  if (typeof ctx.trueCount !== "number") return null;

  const hand = evaluate(ctx.player);
  const dealerValue = rankValue(ctx.dealerUp.rank);
  const alreadySplits = pairAlreadySplits(ctx, hand, dealerValue);

  for (const play of ILLUSTRIOUS_18) {
    if (play.dealerUp !== dealerValue) continue;
    if (!matchesHand(play, ctx.player, hand, alreadySplits)) continue;
    if (fires(play, ctx.trueCount)) return play;
  }
  return null;
}

/**
 * Whether to take insurance at the given true count. Basic strategy never
 * takes insurance (it is a negative-EV side bet against a random hole
 * card); the Illustrious 18 flips that to "take it" once the count shows
 * enough extra tens in the remaining shoe, at true count 3 or higher.
 */
export function insuranceCall(trueCount: number): boolean {
  return trueCount >= INSURANCE_INDEX;
}
