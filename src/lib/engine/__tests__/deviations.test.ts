import { describe, expect, it } from "vitest";
import type { Card, Rank, Suit } from "../cards";
import { ILLUSTRIOUS_18, findDeviation, insuranceCall } from "../deviations";
import { DEFAULT_RULES, basicStrategy, decide, type PlayContext, type Rules } from "../strategy";

/**
 * Coverage plan, matching the task's checklist:
 *  - the table itself: 18 entries, unique ids, `basis` agrees with what
 *    `basicStrategy` actually computes for that cell;
 *  - every deviation fires exactly at its index and not one point short of
 *    it, in the correct direction (atOrAbove vs below);
 *  - legality gating (illegal double/split means the deviation is ignored);
 *  - the pair/hard-total overlap cases (5,5 / 6,6 / 8,8) that could
 *    otherwise let a hard-total deviation wrongly override a pair that
 *    basic strategy would actually split.
 */

function card(rank: Rank, suit: Suit = "S"): Card {
  return { rank, suit };
}

function handOf(...ranks: Rank[]): Card[] {
  return ranks.map((r) => card(r));
}

function ctxFor(
  player: Card[],
  dealerRank: Rank,
  trueCount: number,
  overrides: Partial<PlayContext> = {},
): PlayContext {
  return { player, dealerUp: card(dealerRank), trueCount, ...overrides };
}

describe("ILLUSTRIOUS_18 table shape", () => {
  it("has exactly 18 entries", () => {
    expect(ILLUSTRIOUS_18).toHaveLength(18);
  });

  it("has unique ids", () => {
    const ids = ILLUSTRIOUS_18.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("includes insurance at true count 3 vs an ace", () => {
    const insurance = ILLUSTRIOUS_18.find((p) => p.id === "insurance");
    expect(insurance).toBeDefined();
    expect(insurance?.playerKind).toBe("insurance");
    expect(insurance?.dealerUp).toBe(11);
    expect(insurance?.index).toBe(3);
    expect(insurance?.direction).toBe("atOrAbove");
  });

  it("every non-insurance entry's basis agrees with basicStrategy for that exact cell", () => {
    // The three hard totals late surrender also claims (15 vs 10, 16 vs 9,
    // 16 vs 10) need surrender turned off to expose the underlying
    // hit/stand baseline that `basis` documents; every other cell already
    // agrees under the default rules.
    const surrenderAffected = new Set(["15v10", "16v9", "16v10"]);
    const noSurrender: Rules = { ...DEFAULT_RULES, surrenderAllowed: false };

    for (const play of ILLUSTRIOUS_18) {
      if (play.playerKind === "insurance") continue;

      let player: Card[];
      if (play.playerKind === "pair") {
        const rank = play.playerTotal === 11 ? "A" : (String(play.playerTotal) as Rank);
        player = handOf(rank, rank);
      } else if (play.playerKind === "soft") {
        player = handOf("A", String(play.playerTotal - 11) as Rank);
      } else {
        // Two non-equal ranks per hard total actually used by the table,
        // chosen so they never accidentally form a pair themselves (e.g.
        // hard 12 must not become 6,6, which basicStrategy would instead
        // resolve through the pair-splitting table).
        const nonPairHands: Record<number, [Rank, Rank]> = {
          9: ["5", "4"],
          10: ["6", "4"],
          11: ["6", "5"],
          12: ["7", "5"],
          13: ["9", "4"],
          15: ["10", "5"],
          16: ["10", "6"],
        };
        const pick = nonPairHands[play.playerTotal];
        expect(pick, `no fixture hand for hard ${play.playerTotal}`).toBeDefined();
        player = handOf(...pick);
      }
      const dealerRank = play.dealerUp === 11 ? "A" : (String(play.dealerUp) as Rank);
      const rules = surrenderAffected.has(play.id) ? noSurrender : DEFAULT_RULES;

      expect(
        basicStrategy({ player, dealerUp: card(dealerRank), rules }),
        `${play.id}: basis is "${play.basis}"`,
      ).toBe(play.basis);
    }
  });
});

describe("findDeviation / decide: atOrAbove plays fire at the index and not one short of it", () => {
  interface Case {
    id: string;
    player: Rank[];
    dealer: Rank;
    index: number;
    action: ReturnType<typeof decide>["action"];
    basicAtOneShort: ReturnType<typeof decide>["action"];
  }

  const cases: Case[] = [
    { id: "16v10", player: ["10", "6"], dealer: "10", index: 0, action: "stand", basicAtOneShort: "surrender" },
    { id: "15v10", player: ["10", "5"], dealer: "10", index: 4, action: "stand", basicAtOneShort: "surrender" },
    { id: "TTv5", player: ["10", "10"], dealer: "5", index: 5, action: "split", basicAtOneShort: "stand" },
    { id: "TTv6", player: ["10", "10"], dealer: "6", index: 4, action: "split", basicAtOneShort: "stand" },
    { id: "10v10", player: ["6", "4"], dealer: "10", index: 4, action: "double", basicAtOneShort: "hit" },
    { id: "12v3", player: ["7", "5"], dealer: "3", index: 2, action: "stand", basicAtOneShort: "hit" },
    { id: "12v2", player: ["7", "5"], dealer: "2", index: 3, action: "stand", basicAtOneShort: "hit" },
    { id: "11vA", player: ["6", "5"], dealer: "A", index: 1, action: "double", basicAtOneShort: "hit" },
    { id: "9v2", player: ["5", "4"], dealer: "2", index: 1, action: "double", basicAtOneShort: "hit" },
    { id: "10vA", player: ["6", "4"], dealer: "A", index: 4, action: "double", basicAtOneShort: "hit" },
    { id: "9v7", player: ["5", "4"], dealer: "7", index: 3, action: "double", basicAtOneShort: "hit" },
    { id: "16v9", player: ["10", "6"], dealer: "9", index: 5, action: "stand", basicAtOneShort: "surrender" },
  ];

  for (const { id, player, dealer, index, action, basicAtOneShort } of cases) {
    it(`${id}: fires at true count ${index}`, () => {
      const result = decide(ctxFor(handOf(...player), dealer, index));
      expect(result.action).toBe(action);
      expect(result.source).toBe("deviation");
      expect(result.deviation?.id).toBe(id);
    });

    it(`${id}: does NOT fire one point short, at true count ${index - 1}`, () => {
      const result = decide(ctxFor(handOf(...player), dealer, index - 1));
      expect(result.source).toBe("basic");
      expect(result.action).toBe(basicAtOneShort);
      expect(result.deviation).toBeNull();
    });
  }
});

describe("findDeviation / decide: below-index plays fire only once the count drops past the index", () => {
  interface Case {
    id: string;
    player: Rank[];
    dealer: Rank;
    index: number;
  }

  const cases: Case[] = [
    { id: "13v2", player: ["9", "4"], dealer: "2", index: -1 },
    { id: "12v4", player: ["7", "5"], dealer: "4", index: 0 },
    { id: "12v5", player: ["7", "5"], dealer: "5", index: -2 },
    { id: "12v6", player: ["7", "5"], dealer: "6", index: -1 },
    { id: "13v3", player: ["9", "4"], dealer: "3", index: -2 },
  ];

  for (const { id, player, dealer, index } of cases) {
    it(`${id}: at true count ${index} exactly, basic strategy still stands (deviation has not fired)`, () => {
      const result = decide(ctxFor(handOf(...player), dealer, index));
      expect(result.source).toBe("basic");
      expect(result.action).toBe("stand");
      expect(result.deviation).toBeNull();
    });

    it(`${id}: one point below ${index}, hits instead of standing`, () => {
      const result = decide(ctxFor(handOf(...player), dealer, index - 1));
      expect(result.action).toBe("hit");
      expect(result.source).toBe("deviation");
      expect(result.deviation?.id).toBe(id);
    });

    it(`${id}: reproduces the spec's example sentence template`, () => {
      const result = decide(ctxFor(handOf(...player), dealer, index - 1));
      expect(result.reason).toContain("but");
      expect(result.reason).toMatch(/^Basic says stand, but .* hits at true count below -?\d+\.$/);
    });
  }
});

describe("insuranceCall", () => {
  it("does not take insurance below true count 3", () => {
    expect(insuranceCall(2)).toBe(false);
    expect(insuranceCall(2.9)).toBe(false);
    expect(insuranceCall(-5)).toBe(false);
    expect(insuranceCall(0)).toBe(false);
  });

  it("takes insurance at true count 3 and above", () => {
    expect(insuranceCall(3)).toBe(true);
    expect(insuranceCall(3.1)).toBe(true);
    expect(insuranceCall(10)).toBe(true);
  });
});

describe("decide(): deviation reason text", () => {
  it("matches the spec's exact example for 16 vs 10 when surrender is not in play", () => {
    const result = decide(ctxFor(handOf("8", "8"), "10", 0, { canSplit: false }));
    expect(result.action).toBe("stand");
    expect(result.basicAction).toBe("hit");
    expect(result.reason).toBe("Basic says hit, but 16 vs 10 stands at true count 0 or higher.");
  });

  it("reports surrender as the overridden basic action when surrender is available", () => {
    const result = decide(ctxFor(handOf("10", "6"), "10", 0));
    expect(result.action).toBe("stand");
    expect(result.basicAction).toBe("surrender");
    expect(result.reason).toBe("Basic says surrender, but 16 vs 10 stands at true count 0 or higher.");
  });
});

describe("decide(): illegal deviations fall back to basic strategy", () => {
  it("does not double an 11 vs A with three cards, even at true count 1", () => {
    const result = decide(ctxFor(handOf("5", "3", "3"), "A", 1));
    expect(result.source).toBe("basic");
    expect(result.action).toBe("hit");
    expect(result.deviation).toBeNull();
  });

  it("does not split 10,10 vs 5 when splitting is disallowed, even at true count 5", () => {
    const result = decide(ctxFor(handOf("10", "10"), "5", 5, { canSplit: false }));
    expect(result.source).toBe("basic");
    expect(result.action).toBe("stand");
    expect(result.deviation).toBeNull();
  });

  it("still applies the deviation once the action becomes legal again", () => {
    const result = decide(ctxFor(handOf("10", "10"), "5", 5, { canSplit: true }));
    expect(result.source).toBe("deviation");
    expect(result.action).toBe("split");
  });
});

describe("findDeviation: pairs that basic strategy would actually split never trigger a hard-total play", () => {
  it("5,5 vs 10 is never split, so the 10v10 double deviation applies at true count 4", () => {
    const ctx = ctxFor(handOf("5", "5"), "10", 4);
    const play = findDeviation(ctx);
    expect(play?.id).toBe("10v10");
    expect(decide(ctx).action).toBe("double");
  });

  it("8,8 vs 10 always splits, so the 16v10 stand deviation does not apply at true count 0", () => {
    const ctx = ctxFor(handOf("8", "8"), "10", 0);
    expect(findDeviation(ctx)).toBeNull();
    const result = decide(ctx);
    expect(result.source).toBe("basic");
    expect(result.action).toBe("split");
  });

  it("8,8 vs 9 always splits, so the 16v9 stand deviation does not apply at true count 5", () => {
    const ctx = ctxFor(handOf("8", "8"), "9", 5);
    expect(findDeviation(ctx)).toBeNull();
    expect(decide(ctx).action).toBe("split");
  });

  it("6,6 vs 2 splits under DAS, so the 12v2 stand deviation does not apply at true count 3", () => {
    const rules: Rules = { ...DEFAULT_RULES, doubleAfterSplit: true };
    const ctx = ctxFor(handOf("6", "6"), "2", 3, { rules });
    expect(findDeviation(ctx)).toBeNull();
    expect(decide(ctx).action).toBe("split");
  });

  it("6,6 vs 2 does NOT split without DAS, so the 12v2 stand deviation applies at true count 3", () => {
    const rules: Rules = { ...DEFAULT_RULES, doubleAfterSplit: false };
    const ctx = ctxFor(handOf("6", "6"), "2", 3, { rules });
    const play = findDeviation(ctx);
    expect(play?.id).toBe("12v2");
    expect(decide(ctx).action).toBe("stand");
  });

  it("a pair of 8s that cannot split falls back to hard 16 and can take the 16v10 deviation", () => {
    const ctx = ctxFor(handOf("8", "8"), "10", 0, { canSplit: false });
    const play = findDeviation(ctx);
    expect(play?.id).toBe("16v10");
    expect(decide(ctx).action).toBe("stand");
  });
});

describe("findDeviation: insurance is never returned as a hand-play deviation", () => {
  it("returns null (or a genuine hand deviation) but never the insurance entry itself", () => {
    for (let trueCount = -3; trueCount <= 6; trueCount++) {
      const ctx = ctxFor(handOf("9", "9"), "A", trueCount);
      const play = findDeviation(ctx);
      expect(play?.id).not.toBe("insurance");
    }
  });
});
