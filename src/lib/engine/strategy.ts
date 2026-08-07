/**
 * Blackjack basic strategy engine.
 *
 * Every table in this file encodes full-shoe basic strategy for the rule
 * set the product ships with by default: 6 decks, dealer stands on soft 17
 * (S17), double after split allowed (DAS), late surrender allowed. Tables
 * were checked cell by cell against Blackjack Apprenticeship's published
 * "S17 Basic Strategy" chart (6-8 decks, S17, DAS, late surrender):
 * https://www.blackjackapprenticeship.com/blackjack-strategy-charts/
 *
 * Tables are plain strings, one character per dealer upcard, in the fixed
 * column order [2, 3, 4, 5, 6, 7, 8, 9, 10, A] (see {@link DEALER_COLUMNS}).
 * That makes every row directly comparable to a printed chart: read the
 * object key as the row label and the string left-to-right as the ten
 * columns. Hard/soft codes: H = hit, S = stand, D = double if allowed else
 * hit, X = double if allowed else stand (soft 18 only). Pair codes: Y =
 * split unconditionally, C = split only when double-after-split is
 * offered, N = never split here (fall back to the pair's hard/soft total).
 *
 * `Rules.decks` and `Rules.dealerHitsSoft17` are accepted for interface
 * completeness and are carried through to callers, but this file only ships
 * one set of tables (6-deck S17); changing either field does not currently
 * select a different table. `Rules.resplitAces` is likewise accepted but
 * not consulted by the default `canSplit` computation below, since the
 * simple `hand.isPair && player.length === 2` default cannot by itself
 * distinguish an original pair from a post-resplit one; callers that care
 * about resplit limits should pass `canSplit` explicitly.
 */

import type { Card, Rank } from "./cards";
import { rankValue } from "./cards";
import { evaluate, type HandValue } from "./hand";
import { findDeviation, type IndexPlay } from "./deviations";

/** A single playing-hand decision. Does not include the insurance side bet. */
export type PlayAction = "hit" | "stand" | "double" | "split" | "surrender";

/** Table rules that affect basic strategy. */
export interface Rules {
  /** Number of decks in the shoe. See file header: only 6-deck tables ship today. */
  decks: number;
  /** True if the dealer hits a soft 17. See file header: only S17 tables ship today. */
  dealerHitsSoft17: boolean;
  /** True if doubling is allowed after splitting a pair. */
  doubleAfterSplit: boolean;
  /** True if late surrender is offered on the first two cards. */
  surrenderAllowed: boolean;
  /** True if a pair of aces may be re-split after already splitting aces. */
  resplitAces: boolean;
}

/** 6 decks, S17, DAS, late surrender, no re-splitting aces: the product's default table. */
export const DEFAULT_RULES: Rules = {
  decks: 6,
  dealerHitsSoft17: false,
  doubleAfterSplit: true,
  surrenderAllowed: true,
  resplitAces: false,
};

/**
 * Everything needed to make one playing decision.
 *
 * `canDouble`, `canSplit`, and `canSurrender` default to the normal rules
 * for a fresh two-card hand; pass them explicitly once a hand has grown
 * past two cards, has already been split, or table rules further restrict
 * the option (for example, a max of four split hands).
 */
export interface PlayContext {
  /** The player's current cards, in the order they were dealt. */
  player: Card[];
  /** The dealer's face-up card. */
  dealerUp: Card;
  /** Table rules in effect. Defaults to {@link DEFAULT_RULES}. */
  rules?: Rules;
  /** Current Hi-Lo true count. When present, {@link decide} also consults the Illustrious 18. */
  trueCount?: number;
  /** Whether doubling is currently legal. Defaults to `player.length === 2`. */
  canDouble?: boolean;
  /** Whether splitting is currently legal. Defaults to `isPair && player.length === 2`. */
  canSplit?: boolean;
  /** Whether surrendering is currently legal. Defaults to `player.length === 2 && rules.surrenderAllowed`. */
  canSurrender?: boolean;
  /**
   * True when this hand was produced by splitting a pair. Defaults to
   * false. When true: surrender is always illegal (real tables never offer
   * it on a split hand, so this overrides any explicit `canSurrender`),
   * and if the hand is a one-card draw onto a split ace (its first card is
   * an ace), the hand must stand rather than hit, per the standard
   * one-card-per-split-ace rule. Callers representing a resplit of aces
   * should pass a fresh, non-split-flagged pair instead of relying on this
   * flag to detect it.
   */
  isSplitHand?: boolean;
}

/** The result of {@link decide}: the recommended action plus the reasoning behind it. */
export interface PlayDecision {
  /** The final recommendation: the deviation action if one legally fires, otherwise basic strategy. */
  action: PlayAction;
  /** What basic strategy alone says, ignoring the count. */
  basicAction: PlayAction;
  /** Whether `action` came from basic strategy or an Illustrious 18 deviation. */
  source: "basic" | "deviation";
  /** One short human sentence explaining the recommendation, for the trainer UI. */
  reason: string;
  /** The Illustrious 18 play that produced `action`, or null when `source` is "basic". */
  deviation: IndexPlay | null;
  /** Human label for the hand, e.g. "Hard 16", "Soft 18", "Pair of 8s". */
  handLabel: string;
  /** Human label for the dealer upcard, e.g. "10", "A", "6". */
  dealerLabel: string;
}

/** Dealer upcard values in table column order: 2 through 10, then ace as 11. */
const DEALER_COLUMNS: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/** Index into a table row for a dealer upcard value (2-10, or 11 for ace). */
function dealerColumn(dealerValue: number): number {
  return dealerValue === 11 ? 9 : dealerValue - 2;
}

/**
 * Throws if any row of a strategy table does not have exactly one column
 * per {@link DEALER_COLUMNS} entry. Every table below is a hand-typed
 * literal, so a single dropped or duplicated character would otherwise
 * silently misalign every column after it; this turns that mistake into an
 * immediate, loud failure instead of a subtle wrong answer.
 */
function assertTableShape(name: string, table: Readonly<Record<number, string>>): void {
  for (const [row, codes] of Object.entries(table)) {
    if (codes.length !== DEALER_COLUMNS.length) {
      throw new Error(
        `${name} row ${row} has ${codes.length} columns, expected ${DEALER_COLUMNS.length} (one per dealer upcard 2-10,A)`,
      );
    }
  }
}

/**
 * Hard totals 5-21 vs dealer 2,3,4,5,6,7,8,9,10,A.
 * H = hit, S = stand, D = double if allowed else hit.
 */
const HARD_TOTALS: Readonly<Record<number, string>> = {
  5: "HHHHHHHHHH",
  6: "HHHHHHHHHH",
  7: "HHHHHHHHHH",
  8: "HHHHHHHHHH",
  9: "HDDDDHHHHH",
  10: "DDDDDDDDHH",
  11: "DDDDDDDDDH",
  12: "HHSSSHHHHH",
  13: "SSSSSHHHHH",
  14: "SSSSSHHHHH",
  15: "SSSSSHHHHH",
  16: "SSSSSHHHHH",
  17: "SSSSSSSSSS",
  18: "SSSSSSSSSS",
  19: "SSSSSSSSSS",
  20: "SSSSSSSSSS",
  21: "SSSSSSSSSS",
};

/**
 * Soft totals, A+2 (13) through A+9 (20), vs dealer 2,3,4,5,6,7,8,9,10,A.
 * H = hit, S = stand, D = double if allowed else hit,
 * X = double if allowed else stand (soft 18 only: A,7 stands pat vs 2/7/8
 * when it cannot double, since 18 is already a made hand there).
 */
const SOFT_TOTALS: Readonly<Record<number, string>> = {
  13: "HHHDDHHHHH", // A,2
  14: "HHHDDHHHHH", // A,3
  15: "HHDDDHHHHH", // A,4
  16: "HHDDDHHHHH", // A,5
  17: "HDDDDHHHHH", // A,6
  18: "SXXXXSSHHH", // A,7
  19: "SSSSSSSSSS", // A,8
  20: "SSSSSSSSSS", // A,9
  21: "SSSSSSSSSS", // A,10 (a natural; included only for completeness)
};

/**
 * Pair splitting vs dealer 2,3,4,5,6,7,8,9,10,A, keyed by the pair's
 * per-card rank value (2-10, or 11 for aces).
 * Y = split unconditionally, C = split only if double-after-split is
 * offered, N = never split (fall back to the pair's hard/soft total).
 */
const PAIR_SPLITS: Readonly<Record<number, string>> = {
  2: "CCYYYYNNNN",
  3: "CCYYYYNNNN",
  4: "NNNCCNNNNN",
  5: "NNNNNNNNNN", // never split; always played as hard 10
  6: "CYYYYNNNNN",
  7: "YYYYYYNNNN",
  8: "YYYYYYYYYY", // always split
  9: "YYYYYNYYNN",
  10: "NNNNNNNNNN", // never split; 20 already stands
  11: "YYYYYYYYYY", // always split
};

assertTableShape("HARD_TOTALS", HARD_TOTALS);
assertTableShape("SOFT_TOTALS", SOFT_TOTALS);
assertTableShape("PAIR_SPLITS", PAIR_SPLITS);

/** Resolves a strategy-table letter into a concrete action given whether doubling is currently legal. */
function applyCode(code: string, canDouble: boolean): PlayAction {
  switch (code) {
    case "H":
      return "hit";
    case "S":
      return "stand";
    case "D":
      return canDouble ? "double" : "hit";
    case "X":
      return canDouble ? "double" : "stand";
    default:
      throw new Error(`Unrecognized basic strategy table code "${code}"`);
  }
}

/** Hard-total basic strategy action, ignoring surrender. */
function hardTotalAction(total: number, col: number, canDouble: boolean): PlayAction {
  // Only reachable via an unsplit low pair (2,2 -> hard 4); everything
  // below 5 plays exactly like the always-hit 5-8 row.
  if (total < 5) return "hit";
  const row = HARD_TOTALS[Math.min(total, 21)] ?? "SSSSSSSSSS";
  return applyCode(row[col], canDouble);
}

/** Soft-total basic strategy action. */
function softTotalAction(total: number, col: number, canDouble: boolean): PlayAction {
  // Only reachable via an unsplit A,A (soft 12) when splitting aces is not
  // offered; hitting can never bust a soft 12, so it is always correct.
  if (total <= 12) return "hit";
  const row = SOFT_TOTALS[Math.min(total, 21)] ?? "SSSSSSSSSS";
  return applyCode(row[col], canDouble);
}

/** Split decision for a pair, or null when the table says not to split here. */
function pairSplitAction(rank: Rank, col: number, doubleAfterSplit: boolean): "split" | null {
  const row = PAIR_SPLITS[rankValue(rank)];
  if (!row) return null;
  const code = row[col];
  if (code === "Y") return "split";
  if (code === "C" && doubleAfterSplit) return "split";
  return null;
}

/** Late surrender: hard 16 (non-pair) vs 9, 10, or A; hard 15 (non-pair) vs 10. */
function surrendersHere(hardTotal: number, dealerValue: number): boolean {
  if (hardTotal === 16) return dealerValue === 9 || dealerValue === 10 || dealerValue === 11;
  if (hardTotal === 15) return dealerValue === 10;
  return false;
}

interface Resolved {
  rules: Rules;
  hand: HandValue;
  dealerValue: number;
  col: number;
  canDouble: boolean;
  canSplit: boolean;
  canSurrender: boolean;
  isSplitHand: boolean;
}

/** Fills in every context default exactly once, shared by {@link basicStrategy} and {@link decide}. */
function resolve(ctx: PlayContext): Resolved {
  const rules = ctx.rules ?? DEFAULT_RULES;
  const hand = evaluate(ctx.player);
  const dealerValue = rankValue(ctx.dealerUp.rank);
  const isSplitHand = ctx.isSplitHand ?? false;
  const canDouble = ctx.canDouble ?? ctx.player.length === 2;
  const canSplit = ctx.canSplit ?? (hand.isPair && ctx.player.length === 2);
  // Surrender is never legal on a split hand, regardless of what the
  // caller passes in; real tables do not offer it there.
  const canSurrender = isSplitHand
    ? false
    : ctx.canSurrender ?? (ctx.player.length === 2 && rules.surrenderAllowed);
  return {
    rules,
    hand,
    dealerValue,
    col: dealerColumn(dealerValue),
    canDouble,
    canSplit,
    canSurrender,
    isSplitHand,
  };
}

/**
 * Basic strategy for the given hand, dealer upcard, and rules, ignoring the
 * count entirely. This is a pure lookup against {@link HARD_TOTALS},
 * {@link SOFT_TOTALS}, and {@link PAIR_SPLITS}, plus the late-surrender
 * overlay, with the fallbacks the task calls out explicitly: a disallowed
 * double falls back to hit (or, for soft 18 only, stand); a disallowed
 * split falls back to playing the pair as its hard or soft total; a
 * disallowed surrender falls back to the ordinary hit/stand decision.
 */
export function basicStrategy(ctx: PlayContext): PlayAction {
  const r = resolve(ctx);

  // One card dealt onto a split ace: stand, unless another ace landed and
  // resplitting is both offered by the rules and legal right now.
  if (r.isSplitHand && ctx.player.length === 2 && ctx.player[0].rank === "A") {
    if (!(r.hand.isPair && r.canSplit)) return "stand";
  }

  // Pairs are checked before surrender, so 8,8 (a hard 16 by total) always
  // splits and is never surrendered; that ordering is the only thing that
  // makes "never surrender 8,8" true.
  if (r.hand.isPair && r.canSplit) {
    const split = pairSplitAction(ctx.player[0].rank, r.col, r.rules.doubleAfterSplit);
    if (split) return split;
    // Table says do not split here: fall through and play the pair as its
    // hard/soft total, per spec. This also covers "never split 5s/10s".
  }

  // Surrender never applies to a pair (the only pair whose total overlaps
  // a surrender total is 8,8, which is handled by never reaching here: see
  // above) so this check is unambiguous for genuine hard 15s/16s.
  if (r.canSurrender && !r.hand.isPair && !r.hand.soft && surrendersHere(r.hand.total, r.dealerValue)) {
    return "surrender";
  }

  if (r.hand.soft) {
    return softTotalAction(r.hand.total, r.col, r.canDouble);
  }
  return hardTotalAction(r.hand.total, r.col, r.canDouble);
}

/** Whether an Illustrious 18 action is actually legal to take right now. */
function isLegal(action: PlayAction, r: Resolved): boolean {
  if (action === "double") return r.canDouble;
  if (action === "split") return r.canSplit;
  if (action === "surrender") return r.canSurrender;
  return true; // hit and stand are always legal
}

/** Lowercase present-tense label for a hand label sentence, e.g. "hit", "stands". */
function actionVerb(a: PlayAction): string {
  switch (a) {
    case "hit":
      return "hits";
    case "stand":
      return "stands";
    case "double":
      return "doubles";
    case "split":
      return "splits";
    case "surrender":
      return "surrenders";
  }
}

function basicReason(action: PlayAction, hand: string, dealer: string): string {
  return `${hand} against a ${dealer}: ${actionLabel(action).toLowerCase()}.`;
}

/**
 * Builds the deviation explanation sentence from the *actual* computed
 * basic-strategy action for this context, not `play.basis`. The two agree
 * everywhere except the handful of cells basic strategy would otherwise
 * surrender (hard 15/16 vs 10, hard 16 vs 9): there, `basicAction` reports
 * "surrender" while `play.basis` records the underlying hit/stand call the
 * Illustrious 18 literature quotes the index against. Using the live value
 * keeps this sentence consistent with the `basicAction` field returned
 * alongside it.
 */
function deviationReason(play: IndexPlay, basicAction: PlayAction): string {
  const threshold =
    play.direction === "atOrAbove" ? `${play.index} or higher` : `below ${play.index}`;
  return `Basic says ${actionLabel(basicAction).toLowerCase()}, but ${play.label} ${actionVerb(play.action)} at true count ${threshold}.`;
}

/** Display name for a pair, e.g. "Aces", "8s", "10s" (used for K,Q-style mixed ten pairs too). */
function pairName(value: number): string {
  return value === 11 ? "Aces" : `${value}s`;
}

/** Human label for the current hand, e.g. "Hard 16", "Soft 18", "Pair of 8s", "Blackjack". */
function handLabel(hand: HandValue, cards: readonly Card[]): string {
  if (hand.blackjack) return "Blackjack";
  if (hand.isPair && cards.length === 2) return `Pair of ${pairName(rankValue(cards[0].rank))}`;
  if (hand.busted) return `Bust ${hand.total}`;
  return `${hand.soft ? "Soft" : "Hard"} ${hand.total}`;
}

/** Human label for the dealer's upcard, e.g. "10" for any ten-card, "A" for an ace. */
function dealerLabel(card: Card): string {
  return card.rank === "A" ? "A" : String(rankValue(card.rank));
}

/**
 * The full recommendation for `ctx`: basic strategy, refined by an
 * Illustrious 18 deviation when `ctx.trueCount` is provided and a matching
 * deviation both fires and is currently legal. Only true-count-aware
 * callers see deviations; omit `trueCount` to always get plain basic
 * strategy.
 */
export function decide(ctx: PlayContext): PlayDecision {
  const basicAction = basicStrategy(ctx);
  const r = resolve(ctx);
  const hLabel = handLabel(r.hand, ctx.player);
  const dLabel = dealerLabel(ctx.dealerUp);

  if (typeof ctx.trueCount === "number") {
    const candidate = findDeviation(ctx);
    if (candidate && isLegal(candidate.action, r)) {
      return {
        action: candidate.action,
        basicAction,
        source: "deviation",
        reason: deviationReason(candidate, basicAction),
        deviation: candidate,
        handLabel: hLabel,
        dealerLabel: dLabel,
      };
    }
  }

  return {
    action: basicAction,
    basicAction,
    source: "basic",
    reason: basicReason(basicAction, hLabel, dLabel),
    deviation: null,
    handLabel: hLabel,
    dealerLabel: dLabel,
  };
}

/** Full display name for an action, e.g. "Hit", "Double". */
export function actionLabel(a: PlayAction): string {
  switch (a) {
    case "hit":
      return "Hit";
    case "stand":
      return "Stand";
    case "double":
      return "Double";
    case "split":
      return "Split";
    case "surrender":
      return "Surrender";
  }
}

/** Single-letter chart code for an action, e.g. "H", "D". Matches the letters used in this file's tables. */
export function actionShort(a: PlayAction): string {
  switch (a) {
    case "hit":
      return "H";
    case "stand":
      return "S";
    case "double":
      return "D";
    case "split":
      return "P";
    case "surrender":
      return "R";
  }
}
