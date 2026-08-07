import { describe, it, expect } from "vitest";
import type { Card } from "../cards";
import { RANKS, SUITS } from "../cards";
import type { ShoeState } from "../shoe";
import {
  DEFAULT_DECKS,
  createShoe,
  observe,
  observeMany,
  undo,
  resetShoe,
  isExhausted,
  tenDensity,
  aceDensity,
} from "../shoe";

function oneDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

function fullShoe(decks: number): Card[] {
  const cards: Card[] = [];
  for (let i = 0; i < decks; i++) cards.push(...oneDeck());
  return cards;
}

describe("createShoe", () => {
  it("defaults to a 6-deck shoe", () => {
    const shoe = createShoe();
    expect(shoe.decks).toBe(DEFAULT_DECKS);
    expect(shoe.cardsTotal).toBe(312);
    expect(shoe.cardsRemaining).toBe(312);
    expect(shoe.cardsSeen).toBe(0);
    expect(shoe.running).toBe(0);
    expect(shoe.trueCount).toBe(0);
    expect(shoe.penetration).toBe(0);
    expect(shoe.decksRemaining).toBe(6);
  });

  it("starts every rank at 4 copies per deck", () => {
    const shoe = createShoe(2);
    for (const rank of RANKS) {
      expect(shoe.remainingByRank[rank]).toBe(8);
    }
  });
});

describe("observe", () => {
  it("is pure and never mutates the input state", () => {
    const before = createShoe(1);
    const snapshot = JSON.parse(JSON.stringify(before)) as ShoeState;

    const after = observe(before, { rank: "5", suit: "H" });

    expect(before).toEqual(snapshot);
    expect(after).not.toBe(before);
    expect(after.seen).not.toBe(before.seen);
    expect(after.seen.length).toBe(1);
    expect(before.seen.length).toBe(0);
  });

  it("updates the running count and remainingByRank", () => {
    const shoe = observe(createShoe(1), { rank: "5", suit: "H" });
    expect(shoe.running).toBe(1); // "5" is a low card: Hi-Lo +1
    expect(shoe.remainingByRank["5"]).toBe(3);
    expect(shoe.cardsSeen).toBe(1);
    expect(shoe.cardsRemaining).toBe(51);
  });
});

describe("a full shoe dealt end to end", () => {
  it("returns to running count 0 and penetration 1", () => {
    const shoe = observeMany(createShoe(DEFAULT_DECKS), fullShoe(DEFAULT_DECKS));
    expect(shoe.cardsSeen).toBe(312);
    expect(shoe.cardsRemaining).toBe(0);
    expect(shoe.running).toBe(0);
    expect(shoe.penetration).toBe(1);
    for (const rank of RANKS) {
      expect(shoe.remainingByRank[rank]).toBe(0);
    }
  });

  it("keeps trueCount finite instead of dividing by zero", () => {
    const shoe = observeMany(createShoe(DEFAULT_DECKS), fullShoe(DEFAULT_DECKS));
    expect(shoe.decksRemaining).toBe(0.25);
    expect(Number.isFinite(shoe.trueCount)).toBe(true);
    expect(shoe.trueCount).toBe(0);
  });
});

describe("trueCount divisor floor", () => {
  it("floors decksRemaining at 0.25 near the end of the shoe", () => {
    const almostAllDealt = oneDeck().slice(0, 51); // 1 card left: 1/52 decks, below the floor
    const shoe = observeMany(createShoe(1), almostAllDealt);
    expect(shoe.cardsRemaining).toBe(1);
    expect(shoe.decksRemaining).toBe(0.25);
    expect(Number.isFinite(shoe.trueCount)).toBe(true);
  });
});

describe("undo", () => {
  it("restores the exact prior state", () => {
    const start = createShoe(2);
    const afterOne = observe(start, { rank: "K", suit: "S" });
    const afterTwo = observe(afterOne, { rank: "6", suit: "D" });

    expect(undo(afterTwo)).toEqual(afterOne);
    expect(undo(afterOne)).toEqual(start);
  });

  it("is a no-op on a shoe with nothing observed yet", () => {
    const start = createShoe(1);
    expect(undo(start)).toEqual(start);
  });

  it("round-trips through observe without drift", () => {
    const start = createShoe(1);
    const card: Card = { rank: "A", suit: "C" };
    expect(undo(observe(start, card))).toEqual(start);
  });
});

describe("resetShoe", () => {
  it("returns to a fresh shoe with the same deck count", () => {
    const dealt = observeMany(createShoe(4), oneDeck());
    expect(resetShoe(dealt)).toEqual(createShoe(4));
  });
});

describe("isExhausted", () => {
  it("is true once every copy of a rank has been observed", () => {
    let shoe = createShoe(1);
    expect(isExhausted(shoe, "A")).toBe(false);
    for (const suit of SUITS) {
      shoe = observe(shoe, { rank: "A", suit });
    }
    expect(isExhausted(shoe, "A")).toBe(true);
  });
});

describe("remainingByRank clamping", () => {
  it("never goes negative even if a rank is over-observed", () => {
    let shoe = createShoe(1);
    for (let i = 0; i < 10; i++) {
      shoe = observe(shoe, { rank: "A", suit: "S" });
    }
    expect(shoe.remainingByRank.A).toBe(0);
  });
});

describe("tenDensity / aceDensity", () => {
  it("matches the known fraction of a fresh shoe", () => {
    const shoe = createShoe(1);
    expect(tenDensity(shoe)).toBeCloseTo(16 / 52, 10);
    expect(aceDensity(shoe)).toBeCloseTo(4 / 52, 10);
  });

  it("returns 0 once the shoe is fully dealt instead of dividing by zero", () => {
    const shoe = observeMany(createShoe(1), oneDeck());
    expect(tenDensity(shoe)).toBe(0);
    expect(aceDensity(shoe)).toBe(0);
  });
});

describe("observeMany", () => {
  it("matches the result of sequential observe calls", () => {
    const cards = oneDeck().slice(0, 10);
    const viaMany = observeMany(createShoe(1), cards);
    const viaLoop = cards.reduce((state, card) => observe(state, card), createShoe(1));
    expect(viaMany).toEqual(viaLoop);
  });
});
