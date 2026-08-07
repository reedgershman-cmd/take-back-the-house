import { describe, expect, it } from "vitest";
import { RANKS } from "../cards";
import { drawCard } from "../deal";
import { createShoe, observe } from "../shoe";

/** Deterministic generator so draws are reproducible. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe("drawCard", () => {
  it("returns null on an empty shoe", () => {
    let shoe = createShoe(1);
    for (let i = 0; i < 52; i++) {
      const card = drawCard(shoe, seeded(i + 1));
      expect(card).not.toBeNull();
      shoe = observe(shoe, card!);
    }
    expect(shoe.cardsRemaining).toBe(0);
    expect(drawCard(shoe)).toBeNull();
  });

  it("never draws a rank that is exhausted", () => {
    // Burn every ace out of a single deck, then draw the rest of the shoe.
    let shoe = createShoe(1);
    for (let i = 0; i < 4; i++) shoe = observe(shoe, { rank: "A", suit: "S" });
    expect(shoe.remainingByRank.A).toBe(0);

    const rng = seeded(99);
    for (let i = 0; i < 48; i++) {
      const card = drawCard(shoe, rng);
      expect(card).not.toBeNull();
      expect(card!.rank).not.toBe("A");
      shoe = observe(shoe, card!);
    }
  });

  it("draws every card exactly once across a full deck", () => {
    let shoe = createShoe(1);
    const drawn: Record<string, number> = {};
    const rng = seeded(7);
    for (let i = 0; i < 52; i++) {
      const card = drawCard(shoe, rng)!;
      drawn[card.rank] = (drawn[card.rank] ?? 0) + 1;
      shoe = observe(shoe, card);
    }
    for (const rank of RANKS) {
      expect(drawn[rank]).toBe(4);
    }
  });

  it("leaves the shoe untouched: drawing is not observing", () => {
    const shoe = createShoe(6);
    drawCard(shoe, seeded(3));
    expect(shoe.cardsSeen).toBe(0);
    expect(shoe.running).toBe(0);
  });
});
