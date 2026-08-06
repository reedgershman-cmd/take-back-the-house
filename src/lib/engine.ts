import {
  Card,
  CARDS_IN_SHOE,
  DECKS_IN_SHOE,
  buildShoe,
  basicStrategy,
  correlation,
  handTotal,
  hiLoTag,
  penetration,
  trueCount,
} from "./blackjack";

export type SeatProfile = "normal" | "counter";

export interface SeatHand {
  cards: Card[];
  bet: number;
  trueCountAtBet: number;
  deviated: boolean;
}

export interface Seat {
  id: number;
  label: string;
  profile: SeatProfile;
  occupied: boolean;
  baseUnit: number;
  history: SeatHand[];
  currentCards: Card[];
  currentBet: number;
}

export interface RiskBreakdown {
  correlation: number;
  spread: number;
  deviations: number;
  score: number;
}

export interface TableState {
  shoe: Card[];
  seen: Card[];
  running: number;
  true: number;
  penetration: number;
  seats: Seat[];
  dealerCards: Card[];
  handNumber: number;
}

export const ALERT_THRESHOLD = 65;
export const MIN_HANDS_FOR_SCORE = 4;

export function newSeat(id: number, profile: SeatProfile = "normal"): Seat {
  return {
    id,
    label: `Seat ${id}`,
    profile,
    occupied: true,
    baseUnit: 25,
    history: [],
    currentCards: [],
    currentBet: 0,
  };
}

export function newTable(seatCount = 4): TableState {
  return {
    shoe: buildShoe(),
    seen: [],
    running: 0,
    true: 0,
    penetration: 0,
    seats: Array.from({ length: seatCount }, (_, i) => newSeat(i + 1)),
    dealerCards: [],
    handNumber: 0,
  };
}

/**
 * Bet a seat would place given the count.
 * A counter ramps with the true count; a normal player wobbles randomly.
 */
export function decideBet(seat: Seat, tc: number): number {
  if (seat.profile === "counter") {
    // Classic 1-to-N ramp: table minimum while the count is neutral or negative,
    // scaling hard the moment it goes positive.
    const units = tc <= -0.5 ? 1 : Math.min(12, Math.max(2, Math.round(2 + tc * 3)));
    return seat.baseUnit * units;
  }
  const wobble = [1, 1, 1, 1, 2, 1, 1, 2][Math.floor(Math.random() * 8)];
  return seat.baseUnit * wobble;
}

function drawCard(state: TableState): Card {
  if (state.shoe.length === 0) {
    state.shoe = buildShoe();
    state.seen = [];
    state.running = 0;
  }
  const card = state.shoe.pop()!;
  state.seen.push(card);
  state.running += hiLoTag(card.rank);
  return card;
}

function recount(state: TableState) {
  state.true = trueCount(state.running, state.seen.length, DECKS_IN_SHOE);
  state.penetration = penetration(state.seen.length, DECKS_IN_SHOE);
}

/** Deal one full round: bets are locked from the pre-deal true count, then cards come out. */
export function dealRound(prev: TableState): TableState {
  const state: TableState = {
    ...prev,
    shoe: [...prev.shoe],
    seen: [...prev.seen],
    seats: prev.seats.map((s) => ({ ...s, history: [...s.history], currentCards: [] })),
    dealerCards: [],
  };

  recount(state);
  const tcAtBet = state.true;

  for (const seat of state.seats) {
    if (!seat.occupied) continue;
    seat.currentBet = decideBet(seat, tcAtBet);
  }

  for (let round = 0; round < 2; round++) {
    for (const seat of state.seats) {
      if (!seat.occupied) continue;
      seat.currentCards.push(drawCard(state));
    }
    state.dealerCards.push(drawCard(state));
  }

  const dealerUp = state.dealerCards[0];

  for (const seat of state.seats) {
    if (!seat.occupied) continue;
    const correct = basicStrategy(seat.currentCards, dealerUp);
    // A counter deviates from basic strategy when the count is high (illustrious-18 style).
    const deviated =
      seat.profile === "counter" &&
      tcAtBet >= 3 &&
      (handTotal(seat.currentCards).total === 16 || handTotal(seat.currentCards).total === 12) &&
      correct === "hit";

    seat.history.push({
      cards: [...seat.currentCards],
      bet: seat.currentBet,
      trueCountAtBet: tcAtBet,
      deviated,
    });
  }

  state.handNumber += 1;
  recount(state);
  return state;
}

/**
 * Risk score 0-100 for a seat.
 * Three signals: bet-to-count correlation, bet spread, and count-aligned strategy deviations.
 */
export function riskFor(seat: Seat): RiskBreakdown {
  const hands = seat.history;
  if (hands.length < MIN_HANDS_FOR_SCORE) {
    return { correlation: 0, spread: 0, deviations: 0, score: 0 };
  }

  const bets = hands.map((h) => h.bet);
  const counts = hands.map((h) => h.trueCountAtBet);
  const corr = Math.max(0, correlation(counts, bets));

  const maxBet = Math.max(...bets);
  const minBet = Math.min(...bets);
  const spreadRatio = minBet > 0 ? maxBet / minBet : 1;
  // A 1-2x spread is ordinary player variance; 6x+ is a professional ramp.
  const spread = Math.min(1, Math.max(0, (spreadRatio - 2) / 6));

  // Correlation only means something if the player actually varies their bet.
  // A flat bettor can correlate with the count by chance; that is not a signal.
  const variation = Math.min(1, Math.max(0, (spreadRatio - 1) / 2));

  const deviationCount = hands.filter((h) => h.deviated).length;
  const deviations = Math.min(1, deviationCount / 3);

  // Correlation carries the most weight: a player whose bet size tracks the count
  // this closely is the core signature of advantage play. Spread and strategy
  // deviations corroborate it.
  const score = Math.round(corr * variation * 75 + spread * 15 + deviations * 10);
  return { correlation: corr, spread, deviations, score: Math.min(100, score) };
}

export function shoeProgress(state: TableState): number {
  return state.seen.length / CARDS_IN_SHOE;
}
