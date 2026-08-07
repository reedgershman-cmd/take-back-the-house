"use client";

/**
 * Trainer mode: the learner deals a real physical deck into the app one card
 * at a time. The shoe tracks the count, the coach grades every call, and the
 * scoreboard shows where the leaks are.
 */

import { useCallback, useMemo, useState } from "react";
import type { Card, PlayAction, PlayDecision } from "@/lib/engine";
import { DEFAULT_RULES, createShoe, decide, describeHand, drawCard, observe, resetShoe, undo } from "@/lib/engine";
import type { Attempt, TrainerSession } from "@/lib/trainer";
import { newSession, record } from "@/lib/trainer";
import { pulse } from "@/lib/pagerClient";
import CardEntry, { type EntryTarget } from "@/components/CardEntry";
import CardFace from "@/components/CardFace";
import CoachPanel from "@/components/CoachPanel";
import CountPanel from "@/components/CountPanel";
import ScorePanel from "@/components/ScorePanel";

/** One card as it was dealt, so undo can reverse the table and the shoe together. */
interface Entry {
  card: Card;
  to: EntryTarget;
}

function HandRow({
  title,
  cards,
  emptyText,
  size,
}: {
  title: string;
  cards: Card[];
  emptyText: string;
  size: "md" | "lg";
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">
          {title}
        </span>
        <span className="tabular text-sm font-semibold text-[var(--gold)]">
          {cards.length > 0 ? describeHand(cards) : ""}
        </span>
      </div>
      <div className="mt-2 flex min-h-[6.5rem] items-center gap-2 overflow-x-auto pb-1">
        {cards.length === 0 ? (
          <span className="text-sm text-white/25">{emptyText}</span>
        ) : (
          cards.map((card, i) => (
            <CardFace key={`${card.rank}${card.suit}-${i}`} card={card} size={size} />
          ))
        )}
      </div>
    </div>
  );
}

export default function TrainerPage() {
  const [shoe, setShoe] = useState(() => createShoe(DEFAULT_RULES.decks));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [target, setTarget] = useState<EntryTarget>("player");
  const [session, setSession] = useState<TrainerSession>(() => newSession());
  const [guess, setGuess] = useState<PlayAction | null>(null);
  const [handNumber, setHandNumber] = useState(1);
  const [mode, setMode] = useState<"deal" | "manual">("deal");

  const { player, dealerUp } = useMemo(() => {
    const p: Card[] = [];
    let d: Card | null = null;
    for (const entry of entries) {
      if (entry.to === "dealer") d = entry.card;
      else p.push(entry.card);
    }
    return { player: p, dealerUp: d };
  }, [entries]);

  const decision = useMemo<PlayDecision | null>(() => {
    if (!dealerUp || player.length < 2) return null;
    return decide({
      player,
      dealerUp,
      rules: DEFAULT_RULES,
      trueCount: shoe.trueCount,
    });
  }, [player, dealerUp, shoe.trueCount]);

  const addCard = useCallback(
    (card: Card) => {
      const to = target;
      setEntries((prev) => [...prev, { card, to }]);
      setShoe((prev) => observe(prev, card));
      setGuess(null);
      // Default deal order: first card to the player, second to the dealer
      // upcard, everything after that to the player as they hit.
      if (to === "dealer") setTarget("player");
      else if (player.length === 0 && dealerUp === null) setTarget("dealer");
    },
    [target, player.length, dealerUp],
  );

  const undoCard = useCallback(() => {
    if (entries.length === 0) return;
    setEntries((prev) => prev.slice(0, -1));
    setShoe((s) => undo(s));
    setGuess(null);
  }, [entries.length]);

  /** Deal a fresh hand from the shoe: player, dealer upcard, player. */
  const dealHand = useCallback(() => {
    let next = shoe;
    const dealt: Entry[] = [];
    for (const to of ["player", "dealer", "player"] as const) {
      const card = drawCard(next);
      if (!card) break;
      next = observe(next, card);
      dealt.push({ card, to });
    }
    if (dealt.length < 3) return; // Shoe is spent; the learner needs a new one.
    setEntries(dealt);
    setShoe(next);
    setGuess(null);
    setTarget("player");
  }, [shoe]);

  /** Give the player one more card and re-open the call. */
  const hitOnce = useCallback(() => {
    const card = drawCard(shoe);
    if (!card) return;
    setShoe(observe(shoe, card));
    setEntries((prev) => [...prev, { card, to: "player" }]);
    setGuess(null);
  }, [shoe]);

  const nextHand = useCallback(() => {
    setGuess(null);
    setTarget("player");
    setHandNumber((n) => n + 1);
    if (mode === "deal") {
      dealHand();
      return;
    }
    setEntries([]);
  }, [mode, dealHand]);

  const newShoe = useCallback(() => {
    setShoe((s) => resetShoe(s));
    setEntries([]);
    setGuess(null);
    setTarget("player");
  }, []);

  const resetSession = useCallback(() => {
    setSession(newSession());
    setGuess(null);
  }, []);

  const onGuess = useCallback(
    (action: PlayAction) => {
      if (!decision || !dealerUp || guess !== null) return;
      const attempt: Attempt = {
        handNumber,
        player,
        dealerUp,
        trueCount: shoe.trueCount,
        chosen: action,
        correct: decision.action,
        wasCorrect: action === decision.action,
        usedDeviation: decision.source === "deviation",
        handLabel: decision.handLabel,
      };
      setSession((s) => record(s, attempt));
      setGuess(action);
      // A deviation is the teaching moment, so it outranks the plain right/wrong buzz.
      const pattern = attempt.usedDeviation
        ? "deviation"
        : attempt.wasCorrect
          ? "correct"
          : "incorrect";
      void pulse(pattern, `${decision.handLabel} vs ${decision.dealerLabel}`);
      // When the correct play is to hit, the hand is not over. Deal the next
      // card so the drill continues, after a beat so the verdict lands first.
      if (mode === "deal" && decision.action === "hit") {
        window.setTimeout(hitOnce, 1100);
      }
    },
    [decision, dealerUp, guess, handNumber, player, shoe.trueCount, mode, hitOnce],
  );

  return (
    <main className="mx-auto w-full max-w-[92rem] flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Take Back the House
          </h1>
          <p className="mt-1 text-sm text-white/50 sm:text-base">
            Trainer mode: deal a real deck, learn the correct play.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={nextHand}
            className="rounded-xl bg-[var(--gold)] px-4 py-2.5 text-sm font-bold text-black transition hover:brightness-110 active:scale-95"
          >
            Next hand
          </button>
          <button
            type="button"
            onClick={newShoe}
            className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/[0.12] active:scale-95"
          >
            New shoe
          </button>
          <button
            type="button"
            onClick={resetSession}
            className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/[0.12] active:scale-95"
          >
            Reset session
          </button>
        </div>
      </header>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="rail rounded-[1.75rem] p-2.5">
            <div className="felt rounded-[1.35rem] px-5 py-5 sm:px-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.22em] text-white/60">
                  Hand {handNumber}
                </span>
                <span className="tabular text-xs text-white/55">
                  6 decks, dealer stands on soft 17, double after split, late surrender
                </span>
              </div>
              <div className="mt-4 space-y-5">
                <HandRow
                  title="Dealer"
                  cards={dealerUp ? [dealerUp] : []}
                  emptyText="No upcard yet"
                  size="lg"
                />
                <div className="h-px w-full bg-white/15" />
                <HandRow
                  title="Player"
                  cards={player}
                  emptyText="No cards yet"
                  size="lg"
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">
                How cards arrive
              </span>
              <div className="flex rounded-xl border border-white/15 bg-black/40 p-1">
                <button
                  type="button"
                  onClick={() => setMode("deal")}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                    mode === "deal"
                      ? "bg-[var(--gold)] text-black"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  Deal to me
                </button>
                <button
                  type="button"
                  onClick={() => setMode("manual")}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                    mode === "manual"
                      ? "bg-[var(--gold)] text-black"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  I have a real deck
                </button>
              </div>
            </div>

            {mode === "deal" ? (
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={dealHand}
                  className="rounded-xl bg-[var(--gold)] px-5 py-2.5 text-sm font-bold text-black transition hover:brightness-110 active:scale-95"
                >
                  {entries.length === 0 ? "Deal a hand" : "Deal a new hand"}
                </button>
                <p className="min-w-0 flex-1 text-sm text-white/50">
                  Cards are drawn from the live shoe, so the count you are tracking is real.
                  When the correct play is to hit, the next card comes to you automatically.
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-white/50">
                Deal a physical deck into the app and it will track the shoe for you. Use this
                at a real table.
              </p>
            )}
          </section>

          {mode === "manual" && (
            <CardEntry
              target={target}
              onTargetChange={setTarget}
              onAdd={addCard}
              onUndo={undoCard}
              onNextHand={nextHand}
              hasDealerUp={dealerUp !== null}
            />
          )}

          <CoachPanel
            decision={decision}
            player={player}
            dealerUp={dealerUp}
            guess={guess}
            onGuess={onGuess}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <CountPanel shoe={shoe} />
          <ScorePanel session={session} />
        </div>
      </div>
    </main>
  );
}
