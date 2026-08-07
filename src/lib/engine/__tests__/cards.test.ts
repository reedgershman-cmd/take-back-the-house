import { describe, it, expect } from "vitest";
import type { Card } from "../cards";
import {
  RANKS,
  SUITS,
  hiLo,
  rankValue,
  isTen,
  parseCard,
  formatCard,
  cardCode,
  suitGlyph,
  suitIsRed,
} from "../cards";
import { evaluate, describeHand } from "../hand";

function fullDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

describe("RANKS and SUITS", () => {
  it("has 13 ranks and 4 suits", () => {
    expect(RANKS.length).toBe(13);
    expect(SUITS.length).toBe(4);
  });

  it("builds a 52-card deck", () => {
    expect(fullDeck().length).toBe(52);
  });
});

describe("hiLo", () => {
  it("tags 2-6 as +1, 7-9 as 0, 10/J/Q/K/A as -1", () => {
    expect(hiLo("2")).toBe(1);
    expect(hiLo("3")).toBe(1);
    expect(hiLo("4")).toBe(1);
    expect(hiLo("5")).toBe(1);
    expect(hiLo("6")).toBe(1);
    expect(hiLo("7")).toBe(0);
    expect(hiLo("8")).toBe(0);
    expect(hiLo("9")).toBe(0);
    expect(hiLo("10")).toBe(-1);
    expect(hiLo("J")).toBe(-1);
    expect(hiLo("Q")).toBe(-1);
    expect(hiLo("K")).toBe(-1);
    expect(hiLo("A")).toBe(-1);
  });

  it("sums to zero over a full 52-card deck (the core Hi-Lo invariant)", () => {
    const sum = fullDeck().reduce((total, card) => total + hiLo(card.rank), 0);
    expect(sum).toBe(0);
  });
});

describe("rankValue", () => {
  it("values an ace at 11", () => {
    expect(rankValue("A")).toBe(11);
  });

  it("values every ten-card at 10", () => {
    expect(rankValue("10")).toBe(10);
    expect(rankValue("J")).toBe(10);
    expect(rankValue("Q")).toBe(10);
    expect(rankValue("K")).toBe(10);
  });

  it("values number cards at face value", () => {
    for (const rank of ["2", "3", "4", "5", "6", "7", "8", "9"] as const) {
      expect(rankValue(rank)).toBe(Number(rank));
    }
  });
});

describe("isTen", () => {
  it("is true only for 10, J, Q, K", () => {
    expect(isTen("10")).toBe(true);
    expect(isTen("J")).toBe(true);
    expect(isTen("Q")).toBe(true);
    expect(isTen("K")).toBe(true);
    expect(isTen("A")).toBe(false);
    expect(isTen("9")).toBe(false);
  });
});

describe("parseCard", () => {
  it("parses rank + suit", () => {
    expect(parseCard("AS")).toEqual({ rank: "A", suit: "S" });
    expect(parseCard("10H")).toEqual({ rank: "10", suit: "H" });
    expect(parseCard("TD")).toEqual({ rank: "10", suit: "D" });
    expect(parseCard("KC")).toEqual({ rank: "K", suit: "C" });
  });

  it("is case insensitive and trims surrounding whitespace", () => {
    expect(parseCard("as")).toEqual({ rank: "A", suit: "S" });
    expect(parseCard(" 10h ")).toEqual({ rank: "10", suit: "H" });
    expect(parseCard(" td ")).toEqual({ rank: "10", suit: "D" });
    expect(parseCard("\tqs\n")).toEqual({ rank: "Q", suit: "S" });
  });

  it("defaults to spades for a bare rank", () => {
    expect(parseCard("A")).toEqual({ rank: "A", suit: "S" });
    expect(parseCard("10")).toEqual({ rank: "10", suit: "S" });
    expect(parseCard("T")).toEqual({ rank: "10", suit: "S" });
    expect(parseCard("K")).toEqual({ rank: "K", suit: "S" });
  });

  it("only accepts rank-then-suit order, not suit-then-rank", () => {
    expect(parseCard("SA")).toBeNull();
    expect(parseCard("HK")).toBeNull();
  });

  it("rejects unparseable input", () => {
    expect(parseCard("")).toBeNull();
    expect(parseCard("   ")).toBeNull();
    expect(parseCard("XX")).toBeNull();
    expect(parseCard("1")).toBeNull();
    expect(parseCard("11S")).toBeNull();
    expect(parseCard("AZ")).toBeNull();
  });
});

describe("formatCard / cardCode", () => {
  it("formats with a suit glyph", () => {
    expect(formatCard({ rank: "A", suit: "S" })).toBe("A♠");
    expect(formatCard({ rank: "10", suit: "H" })).toBe("10♥");
  });

  it("codes without a glyph", () => {
    expect(cardCode({ rank: "A", suit: "S" })).toBe("AS");
    expect(cardCode({ rank: "10", suit: "H" })).toBe("10H");
  });
});

describe("suitGlyph / suitIsRed", () => {
  it("returns the right glyph per suit", () => {
    expect(suitGlyph("S")).toBe("♠");
    expect(suitGlyph("H")).toBe("♥");
    expect(suitGlyph("D")).toBe("♦");
    expect(suitGlyph("C")).toBe("♣");
  });

  it("flags hearts and diamonds as red, spades and clubs as not", () => {
    expect(suitIsRed("H")).toBe(true);
    expect(suitIsRed("D")).toBe(true);
    expect(suitIsRed("S")).toBe(false);
    expect(suitIsRed("C")).toBe(false);
  });
});

// hand.ts is tightly coupled to cards.ts (Rank/Card in, HandValue out) and has
// no dedicated test file in this slice, so its ace-demotion correctness is
// covered here.
describe("evaluate (hand.ts ace demotion)", () => {
  it("counts a two-card 21 as blackjack", () => {
    const hand = evaluate([
      { rank: "A", suit: "S" },
      { rank: "K", suit: "H" },
    ]);
    expect(hand.blackjack).toBe(true);
    expect(hand.total).toBe(21);
    expect(hand.soft).toBe(true);
  });

  it("demotes two aces correctly: A,A,9 is soft 21, not blackjack", () => {
    const hand = evaluate([
      { rank: "A", suit: "S" },
      { rank: "A", suit: "H" },
      { rank: "9", suit: "D" },
    ]);
    expect(hand.total).toBe(21);
    expect(hand.soft).toBe(true);
    expect(hand.busted).toBe(false);
    expect(hand.blackjack).toBe(false);
  });

  it("demotes three aces correctly: A,A,A,8 is soft 21", () => {
    const hand = evaluate([
      { rank: "A", suit: "S" },
      { rank: "A", suit: "H" },
      { rank: "A", suit: "D" },
      { rank: "8", suit: "C" },
    ]);
    expect(hand.total).toBe(21);
    expect(hand.soft).toBe(true);
    expect(hand.busted).toBe(false);
  });

  it("A,10,10 is a hard 21, not busted", () => {
    const hand = evaluate([
      { rank: "A", suit: "S" },
      { rank: "10", suit: "H" },
      { rank: "10", suit: "D" },
    ]);
    expect(hand.total).toBe(21);
    expect(hand.soft).toBe(false);
    expect(hand.busted).toBe(false);
    expect(hand.blackjack).toBe(false);
  });

  it("busts a hard hand over 21", () => {
    const hand = evaluate([
      { rank: "K", suit: "S" },
      { rank: "Q", suit: "H" },
      { rank: "5", suit: "D" },
    ]);
    expect(hand.busted).toBe(true);
    expect(hand.total).toBe(25);
  });

  it("mixed ten-cards are isPair but not pairRank", () => {
    const hand = evaluate([
      { rank: "10", suit: "S" },
      { rank: "K", suit: "H" },
    ]);
    expect(hand.isPair).toBe(true);
    expect(hand.pairRank).toBeNull();
  });

  it("sets pairRank only when the two cards share a literal rank", () => {
    const hand = evaluate([
      { rank: "8", suit: "S" },
      { rank: "8", suit: "H" },
    ]);
    expect(hand.isPair).toBe(true);
    expect(hand.pairRank).toBe("8");
  });

  it("describeHand renders the expected labels", () => {
    expect(
      describeHand([
        { rank: "A", suit: "S" },
        { rank: "K", suit: "H" },
      ])
    ).toBe("Blackjack");
    expect(
      describeHand([
        { rank: "8", suit: "S" },
        { rank: "8", suit: "H" },
      ])
    ).toBe("Pair of 8s");
    expect(
      describeHand([
        { rank: "A", suit: "S" },
        { rank: "7", suit: "H" },
      ])
    ).toBe("Soft 18");
    expect(
      describeHand([
        { rank: "9", suit: "S" },
        { rank: "7", suit: "H" },
      ])
    ).toBe("Hard 16");
  });
});
