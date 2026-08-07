/** Card primitives: ranks, suits, parsing, and display. */

export type Rank =
  | "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";
export type Suit = "S" | "H" | "D" | "C";

export interface Card {
  rank: Rank;
  suit: Suit;
}

export const RANKS: readonly Rank[] = [
  "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K",
];
export const SUITS: readonly Suit[] = ["S", "H", "D", "C"];

const SUIT_GLYPHS: Record<Suit, string> = {
  S: "♠",
  H: "♥",
  D: "♦",
  C: "♣",
};

/** Hi-Lo count tag: 2-6 are +1, 7-9 are 0, 10/J/Q/K/A are -1. */
export function hiLo(rank: Rank): -1 | 0 | 1 {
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

/** Blackjack value of a rank: ace is 11, ten-cards are 10, else numeric. */
export function rankValue(rank: Rank): number {
  if (rank === "A") return 11;
  if (isTen(rank)) return 10;
  return Number(rank);
}

/** True for the four ranks worth ten points: 10, J, Q, K. */
export function isTen(rank: Rank): boolean {
  return rank === "10" || rank === "J" || rank === "Q" || rank === "K";
}

// Rank aliases accepted while parsing. "T" is shorthand for "10".
const RANK_ALIASES: Record<string, Rank> = {
  A: "A",
  "2": "2",
  "3": "3",
  "4": "4",
  "5": "5",
  "6": "6",
  "7": "7",
  "8": "8",
  "9": "9",
  "10": "10",
  T: "10",
  J: "J",
  Q: "Q",
  K: "K",
};

function isSuitChar(ch: string): ch is Suit {
  return ch === "S" || ch === "H" || ch === "D" || ch === "C";
}

/**
 * Parse a shorthand card code such as "AS", "10H", "TD", or a bare rank
 * like "K" (defaults to spades). Case insensitive, surrounding whitespace
 * trimmed. Rank always comes first; suit is optional. Returns null for
 * anything that cannot be parsed.
 */
export function parseCard(input: string): Card | null {
  const trimmed = input.trim().toUpperCase();
  if (trimmed.length === 0) return null;

  // Try rank + explicit trailing suit first.
  const lastChar = trimmed[trimmed.length - 1];
  if (trimmed.length > 1 && isSuitChar(lastChar)) {
    const rankPart = trimmed.slice(0, -1);
    const rank = RANK_ALIASES[rankPart];
    if (rank) return { rank, suit: lastChar };
  }

  // Fall back to a bare rank with the default suit (spades).
  const rank = RANK_ALIASES[trimmed];
  if (rank) return { rank, suit: "S" };

  return null;
}

/** Render a card as rank plus suit glyph, e.g. { rank: "A", suit: "S" } -> "A♠". */
export function formatCard(card: Card): string {
  return `${card.rank}${suitGlyph(card.suit)}`;
}

/** Compact ASCII code for a card, e.g. "AS", "10H". */
export function cardCode(card: Card): string {
  return `${card.rank}${card.suit}`;
}

/** Unicode glyph for a suit. */
export function suitGlyph(suit: Suit): string {
  return SUIT_GLYPHS[suit];
}

/** True for hearts and diamonds. */
export function suitIsRed(suit: Suit): boolean {
  return suit === "H" || suit === "D";
}
