export type Rank =
  | "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";
export type Suit = "S" | "H" | "D" | "C";

export interface Card {
  rank: Rank;
  suit: Suit;
}

export const RANKS: Rank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const SUITS: Suit[] = ["S", "H", "D", "C"];

export const DECKS_IN_SHOE = 6;
export const CARDS_IN_SHOE = DECKS_IN_SHOE * 52;

/** Hi-Lo tag: 2-6 are +1, 7-9 are 0, 10/J/Q/K/A are -1. */
export function hiLoTag(rank: Rank): number {
  switch (rank) {
    case "2":
    case "3":
    case "4":
    case "5":
    case "6":
      return 1;
    case "7":
    case "8":
    case "9":
      return 0;
    default:
      return -1;
  }
}

export function cardValue(rank: Rank): number {
  if (rank === "A") return 11;
  if (rank === "10" || rank === "J" || rank === "Q" || rank === "K") return 10;
  return Number(rank);
}

export function handTotal(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === "A") aces += 1;
    total += cardValue(c.rank);
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, soft: aces > 0 };
}

export function buildShoe(decks = DECKS_IN_SHOE): Card[] {
  const shoe: Card[] = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        shoe.push({ rank, suit });
      }
    }
  }
  return shuffle(shoe);
}

export function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function runningCount(seen: Card[]): number {
  return seen.reduce((sum, c) => sum + hiLoTag(c.rank), 0);
}

/** True count = running count divided by decks remaining (floor 0.5 to avoid blowups). */
export function trueCount(running: number, cardsSeen: number, decks = DECKS_IN_SHOE): number {
  const decksRemaining = Math.max(0.5, (decks * 52 - cardsSeen) / 52);
  return running / decksRemaining;
}

export function penetration(cardsSeen: number, decks = DECKS_IN_SHOE): number {
  return cardsSeen / (decks * 52);
}

export type Action = "hit" | "stand" | "double" | "split";

/**
 * Basic strategy for a 6-deck shoe, dealer stands on soft 17.
 * Condensed to the decisions that matter for deviation scoring.
 */
export function basicStrategy(player: Card[], dealerUp: Card): Action {
  const { total, soft } = handTotal(player);
  const up = cardValue(dealerUp.rank) === 11 ? 11 : cardValue(dealerUp.rank);
  const canDouble = player.length === 2;

  if (player.length === 2 && player[0].rank === player[1].rank) {
    const r = player[0].rank;
    if (r === "A" || r === "8") return "split";
    if (r === "9" && up !== 7 && up <= 9) return "split";
    if ((r === "2" || r === "3" || r === "7") && up <= 7) return "split";
    if (r === "6" && up <= 6) return "split";
    if (r === "4" && (up === 5 || up === 6)) return "split";
  }

  if (soft) {
    if (total >= 19) return "stand";
    if (total === 18) {
      if (up >= 9) return "hit";
      if (up >= 3 && up <= 6 && canDouble) return "double";
      return "stand";
    }
    if (total === 17 && up >= 3 && up <= 6 && canDouble) return "double";
    if ((total === 15 || total === 16) && up >= 4 && up <= 6 && canDouble) return "double";
    if ((total === 13 || total === 14) && (up === 5 || up === 6) && canDouble) return "double";
    return "hit";
  }

  if (total >= 17) return "stand";
  if (total >= 13 && up <= 6) return "stand";
  if (total === 12) return up >= 4 && up <= 6 ? "stand" : "hit";
  if (total === 11) return canDouble ? "double" : "hit";
  if (total === 10) return up <= 9 && canDouble ? "double" : "hit";
  if (total === 9) return up >= 3 && up <= 6 && canDouble ? "double" : "hit";
  return "hit";
}

/** Pearson correlation. Returns 0 when undefined (no variance or too few points). */
export function correlation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx === 0 || dy === 0) return 0;
  return num / Math.sqrt(dx * dy);
}
