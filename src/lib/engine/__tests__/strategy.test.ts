import { describe, expect, it } from "vitest";
import type { Card, Rank, Suit } from "../cards";
import {
  DEFAULT_RULES,
  actionLabel,
  actionShort,
  basicStrategy,
  decide,
  type PlayAction,
  type PlayContext,
  type Rules,
} from "../strategy";

/**
 * These tests spot-check `basicStrategy` against a printed 6-deck, S17,
 * DAS, late-surrender chart (Blackjack Apprenticeship's published "S17
 * Basic Strategy" card) cell by cell, verify every fallback the task calls
 * out explicitly, and check `decide`'s labels and reason text. Deviation
 * behavior lives in deviations.test.ts.
 */

function card(rank: Rank, suit: Suit = "S"): Card {
  return { rank, suit };
}

/** Builds a hand from a list of ranks, defaulting every card to spades (suit never matters to strategy). */
function handOf(...ranks: Rank[]): Card[] {
  return ranks.map((r) => card(r));
}

function ctxFor(
  player: Card[],
  dealerRank: Rank,
  overrides: Partial<PlayContext> = {},
): PlayContext {
  return { player, dealerUp: card(dealerRank), ...overrides };
}

describe("basicStrategy: hard totals", () => {
  interface Case {
    desc: string;
    player: Rank[];
    dealer: Rank;
    want: PlayAction;
  }

  const cases: Case[] = [
    { desc: "hard 8 vs 6 hits", player: ["5", "3"], dealer: "6", want: "hit" },
    { desc: "hard 9 vs 2 hits", player: ["5", "4"], dealer: "2", want: "hit" },
    { desc: "hard 9 vs 3 doubles", player: ["5", "4"], dealer: "3", want: "double" },
    { desc: "hard 9 vs 6 doubles", player: ["5", "4"], dealer: "6", want: "double" },
    { desc: "hard 9 vs 7 hits", player: ["5", "4"], dealer: "7", want: "hit" },
    { desc: "hard 10 vs 9 doubles", player: ["6", "4"], dealer: "9", want: "double" },
    { desc: "hard 10 vs 10 hits", player: ["6", "4"], dealer: "10", want: "hit" },
    { desc: "hard 10 vs A hits", player: ["6", "4"], dealer: "A", want: "hit" },
    { desc: "hard 11 vs 10 doubles", player: ["6", "5"], dealer: "10", want: "double" },
    { desc: "hard 11 vs A hits (S17: no double vs ace)", player: ["6", "5"], dealer: "A", want: "hit" },
    { desc: "hard 12 vs 2 hits", player: ["7", "5"], dealer: "2", want: "hit" },
    { desc: "hard 12 vs 3 hits", player: ["7", "5"], dealer: "3", want: "hit" },
    { desc: "hard 12 vs 4 stands", player: ["7", "5"], dealer: "4", want: "stand" },
    { desc: "hard 12 vs 6 stands", player: ["7", "5"], dealer: "6", want: "stand" },
    { desc: "hard 12 vs 7 hits", player: ["7", "5"], dealer: "7", want: "hit" },
    { desc: "hard 13 vs 6 stands", player: ["9", "4"], dealer: "6", want: "stand" },
    { desc: "hard 13 vs 7 hits", player: ["9", "4"], dealer: "7", want: "hit" },
    { desc: "hard 14 vs 2 stands", player: ["9", "5"], dealer: "2", want: "stand" },
    { desc: "hard 16 vs 6 stands", player: ["10", "6"], dealer: "6", want: "stand" },
    { desc: "hard 16 vs 7 hits", player: ["10", "6"], dealer: "7", want: "hit" },
    { desc: "hard 17 vs A stands", player: ["10", "7"], dealer: "A", want: "stand" },
    { desc: "hard 21 vs A stands", player: ["9", "5", "7"], dealer: "A", want: "stand" },
  ];

  for (const { desc, player, dealer, want } of cases) {
    it(desc, () => {
      expect(basicStrategy(ctxFor(handOf(...player), dealer))).toBe(want);
    });
  }
});

describe("basicStrategy: soft totals", () => {
  interface Case {
    desc: string;
    player: Rank[];
    dealer: Rank;
    want: PlayAction;
  }

  const cases: Case[] = [
    { desc: "soft 13 (A,2) vs 4 hits", player: ["A", "2"], dealer: "4", want: "hit" },
    { desc: "soft 13 (A,2) vs 5 doubles", player: ["A", "2"], dealer: "5", want: "double" },
    { desc: "soft 13 (A,2) vs 6 doubles", player: ["A", "2"], dealer: "6", want: "double" },
    { desc: "soft 13 (A,2) vs 7 hits", player: ["A", "2"], dealer: "7", want: "hit" },
    { desc: "soft 15 (A,4) vs 3 hits", player: ["A", "4"], dealer: "3", want: "hit" },
    { desc: "soft 15 (A,4) vs 4 doubles", player: ["A", "4"], dealer: "4", want: "double" },
    { desc: "soft 17 (A,6) vs 2 hits", player: ["A", "6"], dealer: "2", want: "hit" },
    { desc: "soft 17 (A,6) vs 3 doubles", player: ["A", "6"], dealer: "3", want: "double" },
    { desc: "soft 17 (A,6) vs 7 hits", player: ["A", "6"], dealer: "7", want: "hit" },
    { desc: "soft 18 (A,7) vs 2 stands", player: ["A", "7"], dealer: "2", want: "stand" },
    { desc: "soft 18 (A,7) vs 3 doubles", player: ["A", "7"], dealer: "3", want: "double" },
    { desc: "soft 18 (A,7) vs 6 doubles", player: ["A", "7"], dealer: "6", want: "double" },
    { desc: "soft 18 (A,7) vs 7 stands", player: ["A", "7"], dealer: "7", want: "stand" },
    { desc: "soft 18 (A,7) vs 8 stands", player: ["A", "7"], dealer: "8", want: "stand" },
    { desc: "soft 18 (A,7) vs 9 hits", player: ["A", "7"], dealer: "9", want: "hit" },
    { desc: "soft 18 (A,7) vs A hits", player: ["A", "7"], dealer: "A", want: "hit" },
    { desc: "soft 19 (A,8) vs 6 stands", player: ["A", "8"], dealer: "6", want: "stand" },
    { desc: "soft 19 (A,8) vs A stands", player: ["A", "8"], dealer: "A", want: "stand" },
    { desc: "soft 20 (A,9) vs 6 stands", player: ["A", "9"], dealer: "6", want: "stand" },
  ];

  for (const { desc, player, dealer, want } of cases) {
    it(desc, () => {
      expect(basicStrategy(ctxFor(handOf(...player), dealer))).toBe(want);
    });
  }
});

describe("basicStrategy: pairs", () => {
  interface Case {
    desc: string;
    player: Rank[];
    dealer: Rank;
    want: PlayAction;
    rules?: Partial<Rules>;
  }

  const cases: Case[] = [
    { desc: "A,A vs 2 always splits", player: ["A", "A"], dealer: "2", want: "split" },
    { desc: "A,A vs A always splits", player: ["A", "A"], dealer: "A", want: "split" },
    { desc: "8,8 vs 5 always splits", player: ["8", "8"], dealer: "5", want: "split" },
    { desc: "8,8 vs A always splits", player: ["8", "8"], dealer: "A", want: "split" },
    { desc: "10,10 vs 6 stands (never split tens)", player: ["10", "10"], dealer: "6", want: "stand" },
    { desc: "K,Q vs 6 stands (mixed tens count as a pair, never split)", player: ["K", "Q"], dealer: "6", want: "stand" },
    { desc: "5,5 vs 6 doubles (never split, played as hard 10)", player: ["5", "5"], dealer: "6", want: "double" },
    { desc: "5,5 vs 10 hits (never split, played as hard 10)", player: ["5", "5"], dealer: "10", want: "hit" },
    { desc: "9,9 vs 7 stands (18 is good enough vs a made 17)", player: ["9", "9"], dealer: "7", want: "stand" },
    { desc: "9,9 vs 8 splits", player: ["9", "9"], dealer: "8", want: "split" },
    { desc: "9,9 vs 10 stands", player: ["9", "9"], dealer: "10", want: "stand" },
    { desc: "9,9 vs A stands", player: ["9", "9"], dealer: "A", want: "stand" },
    { desc: "7,7 vs 7 splits", player: ["7", "7"], dealer: "7", want: "split" },
    { desc: "7,7 vs 8 hits", player: ["7", "7"], dealer: "8", want: "hit" },
    {
      desc: "2,2 vs 3 splits with DAS",
      player: ["2", "2"],
      dealer: "3",
      want: "split",
      rules: { doubleAfterSplit: true },
    },
    {
      desc: "2,2 vs 3 hits without DAS (loses the vs-2 AND vs-3 column)",
      player: ["2", "2"],
      dealer: "3",
      want: "hit",
      rules: { doubleAfterSplit: false },
    },
    {
      desc: "2,2 vs 4 splits even without DAS",
      player: ["2", "2"],
      dealer: "4",
      want: "split",
      rules: { doubleAfterSplit: false },
    },
    {
      desc: "3,3 vs 3 hits without DAS (loses the vs-2 AND vs-3 column)",
      player: ["3", "3"],
      dealer: "3",
      want: "hit",
      rules: { doubleAfterSplit: false },
    },
    {
      desc: "3,3 vs 4 splits without DAS",
      player: ["3", "3"],
      dealer: "4",
      want: "split",
      rules: { doubleAfterSplit: false },
    },
    {
      desc: "4,4 vs 5 splits with DAS",
      player: ["4", "4"],
      dealer: "5",
      want: "split",
      rules: { doubleAfterSplit: true },
    },
    {
      desc: "4,4 vs 5 hits without DAS",
      player: ["4", "4"],
      dealer: "5",
      want: "hit",
      rules: { doubleAfterSplit: false },
    },
    {
      desc: "4,4 vs 4 hits even with DAS (narrower than the vs-5/vs-6 window)",
      player: ["4", "4"],
      dealer: "4",
      want: "hit",
      rules: { doubleAfterSplit: true },
    },
    {
      desc: "6,6 vs 2 splits with DAS",
      player: ["6", "6"],
      dealer: "2",
      want: "split",
      rules: { doubleAfterSplit: true },
    },
    {
      desc: "6,6 vs 2 hits without DAS",
      player: ["6", "6"],
      dealer: "2",
      want: "hit",
      rules: { doubleAfterSplit: false },
    },
    {
      desc: "6,6 vs 3 splits regardless of DAS",
      player: ["6", "6"],
      dealer: "3",
      want: "split",
      rules: { doubleAfterSplit: false },
    },
    { desc: "6,6 vs 7 hits", player: ["6", "6"], dealer: "7", want: "hit" },
  ];

  for (const { desc, player, dealer, want, rules } of cases) {
    it(desc, () => {
      const fullRules: Rules = { ...DEFAULT_RULES, ...rules };
      expect(basicStrategy(ctxFor(handOf(...player), dealer, { rules: fullRules }))).toBe(want);
    });
  }
});

describe("basicStrategy: late surrender", () => {
  it("surrenders hard 16 vs 9", () => {
    expect(basicStrategy(ctxFor(handOf("10", "6"), "9"))).toBe("surrender");
  });

  it("surrenders hard 16 vs 10", () => {
    expect(basicStrategy(ctxFor(handOf("10", "6"), "10"))).toBe("surrender");
  });

  it("surrenders hard 16 vs A", () => {
    expect(basicStrategy(ctxFor(handOf("10", "6"), "A"))).toBe("surrender");
  });

  it("does not surrender hard 16 vs 8 (falls back to hit)", () => {
    expect(basicStrategy(ctxFor(handOf("10", "6"), "8"))).toBe("hit");
  });

  it("surrenders hard 15 vs 10", () => {
    expect(basicStrategy(ctxFor(handOf("10", "5"), "10"))).toBe("surrender");
  });

  it("does not surrender hard 15 vs 9 (falls back to hit)", () => {
    expect(basicStrategy(ctxFor(handOf("10", "5"), "9"))).toBe("hit");
  });

  it("never surrenders a pair of 8s vs 10, splits instead", () => {
    expect(basicStrategy(ctxFor(handOf("8", "8"), "10"))).toBe("split");
  });

  it("never surrenders a pair of 8s vs A, splits instead", () => {
    expect(basicStrategy(ctxFor(handOf("8", "8"), "A"))).toBe("split");
  });

  it("falls back to hit on hard 16 vs 10 when surrender is not allowed", () => {
    const rules: Rules = { ...DEFAULT_RULES, surrenderAllowed: false };
    expect(basicStrategy(ctxFor(handOf("10", "6"), "10", { rules }))).toBe("hit");
  });

  it("falls back to hit on hard 16 vs 10 when canSurrender is explicitly false", () => {
    expect(basicStrategy(ctxFor(handOf("10", "6"), "10", { canSurrender: false }))).toBe("hit");
  });
});

describe("basicStrategy: fallbacks when an option is unavailable", () => {
  it("hard 11 vs 6 hits when doubling is not allowed (never falls back to stand)", () => {
    expect(basicStrategy(ctxFor(handOf("6", "5"), "6", { canDouble: false }))).toBe("hit");
  });

  it("hard 9 vs 3 hits when doubling is not allowed", () => {
    expect(basicStrategy(ctxFor(handOf("5", "4"), "3", { canDouble: false }))).toBe("hit");
  });

  it("soft 18 (A,7) vs 3 doubles when allowed", () => {
    expect(basicStrategy(ctxFor(handOf("A", "7"), "3"))).toBe("double");
  });

  it("soft 18 (A,7) vs 3 stands when doubling is not allowed (soft 18 is already made)", () => {
    expect(basicStrategy(ctxFor(handOf("A", "7"), "3", { canDouble: false }))).toBe("stand");
  });

  it("soft 17 (A,6) vs 4 hits when doubling is not allowed (soft 17 is not made)", () => {
    expect(basicStrategy(ctxFor(handOf("A", "6"), "4", { canDouble: false }))).toBe("hit");
  });

  it("soft 16 (A,5) vs 5 hits when doubling is not allowed", () => {
    expect(basicStrategy(ctxFor(handOf("A", "5"), "5", { canDouble: false }))).toBe("hit");
  });

  it("cannot double a 3-card 11 (canDouble defaults false past two cards)", () => {
    expect(basicStrategy(ctxFor(handOf("5", "3", "3"), "6"))).toBe("hit");
  });

  it("pair of 2s plays as hard 4 (hits) when split is not allowed", () => {
    expect(basicStrategy(ctxFor(handOf("2", "2"), "9", { canSplit: false }))).toBe("hit");
  });

  it("pair of 3s plays as hard 6 (hits) when split is not allowed", () => {
    expect(basicStrategy(ctxFor(handOf("3", "3"), "2", { canSplit: false }))).toBe("hit");
  });

  it("pair of 6s plays as hard 12 (stands vs 5) when split is not allowed", () => {
    expect(basicStrategy(ctxFor(handOf("6", "6"), "5", { canSplit: false }))).toBe("stand");
  });

  it("pair of 6s plays as hard 12 (hits vs 2) when split is not allowed", () => {
    expect(basicStrategy(ctxFor(handOf("6", "6"), "2", { canSplit: false }))).toBe("hit");
  });

  it("pair of 8s vs 10 still never surrenders when split is not allowed (hits the hard 16 instead)", () => {
    expect(basicStrategy(ctxFor(handOf("8", "8"), "10", { canSplit: false }))).toBe("hit");
  });

  it("pair of 8s vs 6 plays as hard 16 (stands) when split is not allowed", () => {
    expect(basicStrategy(ctxFor(handOf("8", "8"), "6", { canSplit: false }))).toBe("stand");
  });

  it("pair of aces plays as soft 12 (hits; cannot bust) when split is not allowed", () => {
    expect(basicStrategy(ctxFor(handOf("A", "A"), "6", { canSplit: false }))).toBe("hit");
  });

  it("pair of aces vs A plays as soft 12 (hits) when split is not allowed", () => {
    expect(basicStrategy(ctxFor(handOf("A", "A"), "A", { canSplit: false }))).toBe("hit");
  });
});

describe("basicStrategy: split-ace one-card rule", () => {
  it("stands on a one-card draw onto a split ace", () => {
    const ctx = ctxFor(handOf("A", "9"), "6", { isSplitHand: true });
    expect(basicStrategy(ctx)).toBe("stand");
  });

  it("stands on a split ace even when the total would normally hit (soft 13)", () => {
    const ctx = ctxFor(handOf("A", "2"), "6", { isSplitHand: true });
    expect(basicStrategy(ctx)).toBe("stand");
  });

  it("never surrenders a split hand, even a hard 16 vs 10", () => {
    const ctx = ctxFor(handOf("10", "6"), "10", { isSplitHand: true });
    expect(basicStrategy(ctx)).toBe("hit");
  });

  it("never surrenders a split hand even if canSurrender is explicitly forced true", () => {
    const ctx = ctxFor(handOf("10", "6"), "10", { isSplitHand: true, canSurrender: true });
    expect(basicStrategy(ctx)).toBe("hit");
  });
});

describe("basicStrategy: dealer upcard normalization", () => {
  it("treats a dealer king the same as a dealer ten for surrender", () => {
    expect(basicStrategy(ctxFor(handOf("10", "6"), "K"))).toBe("surrender");
  });

  it("treats a dealer jack the same as a dealer ten for doubling hard 11", () => {
    expect(basicStrategy(ctxFor(handOf("6", "5"), "J"))).toBe("double");
  });

  it("treats a dealer queen the same as a dealer ten (hard 12 hits)", () => {
    expect(basicStrategy(ctxFor(handOf("7", "5"), "Q"))).toBe("hit");
  });
});

describe("decide(): basic-path reason text and labels", () => {
  it("matches the spec's plain-reason template when no count is supplied", () => {
    const rules: Rules = { ...DEFAULT_RULES, surrenderAllowed: false };
    const result = decide(ctxFor(handOf("10", "6"), "10", { rules }));
    expect(result.source).toBe("basic");
    expect(result.action).toBe("hit");
    expect(result.basicAction).toBe("hit");
    expect(result.deviation).toBeNull();
    expect(result.handLabel).toBe("Hard 16");
    expect(result.dealerLabel).toBe("10");
    expect(result.reason).toBe("Hard 16 against a 10: hit.");
  });

  it("labels a ten-value dealer card by its point value, not its rank glyph", () => {
    const result = decide(ctxFor(handOf("9", "9"), "K"));
    expect(result.dealerLabel).toBe("10");
  });

  it("labels an ace dealer upcard as A", () => {
    const result = decide(ctxFor(handOf("9", "9"), "A"));
    expect(result.dealerLabel).toBe("A");
  });

  it("labels a soft hand", () => {
    const result = decide(ctxFor(handOf("A", "7"), "9"));
    expect(result.handLabel).toBe("Soft 18");
  });

  it("labels a pair by rank name", () => {
    const result = decide(ctxFor(handOf("8", "8"), "9"));
    expect(result.handLabel).toBe("Pair of 8s");
  });

  it("labels a pair of aces as Aces", () => {
    const result = decide(ctxFor(handOf("A", "A"), "9"));
    expect(result.handLabel).toBe("Pair of Aces");
  });

  it("labels a mixed ten pair (K,Q) by value, not rank", () => {
    const result = decide(ctxFor(handOf("K", "Q"), "9"));
    expect(result.handLabel).toBe("Pair of 10s");
  });

  it("labels a natural as Blackjack", () => {
    const result = decide(ctxFor(handOf("A", "K"), "9"));
    expect(result.handLabel).toBe("Blackjack");
  });

  it("does not consult deviations when trueCount is omitted, even for a 16 vs 10", () => {
    const result = decide(ctxFor(handOf("10", "6"), "10"));
    expect(result.source).toBe("basic");
    expect(result.deviation).toBeNull();
  });
});

describe("actionLabel and actionShort", () => {
  const table: Array<[PlayAction, string, string]> = [
    ["hit", "Hit", "H"],
    ["stand", "Stand", "S"],
    ["double", "Double", "D"],
    ["split", "Split", "P"],
    ["surrender", "Surrender", "R"],
  ];

  for (const [action, label, short] of table) {
    it(`${action} -> "${label}" / "${short}"`, () => {
      expect(actionLabel(action)).toBe(label);
      expect(actionShort(action)).toBe(short);
    });
  }
});
