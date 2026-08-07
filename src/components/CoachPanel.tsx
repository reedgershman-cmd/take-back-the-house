"use client";

/**
 * The coach: the learner calls the play first, then the engine's answer and
 * its reasoning are revealed. Illegal actions are disabled rather than
 * hidden so the learner still sees the full menu.
 */

import type { Card, PlayAction, PlayDecision } from "@/lib/engine";
import { actionLabel, evaluate } from "@/lib/engine";

interface CoachPanelProps {
  /** Null until the hand has 2+ player cards and a dealer upcard. */
  decision: PlayDecision | null;
  player: Card[];
  dealerUp: Card | null;
  /** What the learner called, or null if they have not called yet. */
  guess: PlayAction | null;
  onGuess: (action: PlayAction) => void;
}

const ACTIONS: readonly PlayAction[] = ["hit", "stand", "double", "split", "surrender"];

function isLegal(action: PlayAction, player: Card[]): boolean {
  const twoCards = player.length === 2;
  if (action === "split") return twoCards && evaluate(player).isPair;
  if (action === "double" || action === "surrender") return twoCards;
  return true;
}

export default function CoachPanel({
  decision,
  player,
  dealerUp,
  guess,
  onGuess,
}: CoachPanelProps) {
  const ready = decision !== null;
  const revealed = guess !== null && ready;
  const correct = revealed && decision.action === guess;

  let hint = "Deal a card to start the hand.";
  if (player.length === 0 && dealerUp) hint = "Now deal the player two cards.";
  else if (player.length > 0 && !dealerUp) hint = "Now deal the dealer upcard.";
  else if (player.length === 1 && dealerUp) hint = "One more card to the player.";

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/60">
          Your call
        </h2>
        {ready ? (
          <span className="tabular text-xs text-white/45">
            {decision.handLabel} vs dealer {decision.dealerLabel}
          </span>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {ACTIONS.map((action) => {
          const legal = isLegal(action, player);
          const disabled = !ready || !legal || revealed;
          const picked = guess === action;
          const isAnswer = revealed && decision.action === action;

          let tone =
            "border-white/15 bg-white/[0.06] text-white hover:border-[var(--gold)] hover:bg-[var(--gold)] hover:text-black";
          if (disabled && !picked && !isAnswer) {
            tone = "border-white/5 bg-white/[0.02] text-white/25";
          }
          if (isAnswer) {
            tone = "border-emerald-400 bg-emerald-400 text-black";
          } else if (picked) {
            tone = "border-rose-400 bg-rose-500/20 text-rose-300";
          }

          return (
            <button
              key={action}
              type="button"
              disabled={disabled}
              onClick={() => onGuess(action)}
              className={`rounded-xl border px-2 py-3 text-sm font-bold transition ${tone} ${
                disabled ? "cursor-not-allowed" : "active:scale-95"
              }`}
            >
              {actionLabel(action)}
            </button>
          );
        })}
      </div>

      {!ready ? (
        <p className="mt-4 text-sm text-white/40">{hint}</p>
      ) : !revealed ? (
        <p className="mt-4 text-sm text-white/45">
          Call the play. The correct answer stays hidden until you do.
        </p>
      ) : (
        <div className="mt-4 rounded-xl border border-white/10 bg-black/40 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wider ${
                correct ? "bg-emerald-400 text-black" : "bg-rose-500 text-white"
              }`}
            >
              {correct ? "Correct" : "Wrong"}
            </span>
            <span className="text-4xl font-bold leading-none text-white">
              {actionLabel(decision.action)}
            </span>
            {decision.source === "deviation" ? (
              <span className="rounded-full border border-[var(--gold)] bg-[var(--gold)]/15 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[var(--gold)]">
                Count deviation
              </span>
            ) : null}
          </div>

          {decision.source === "deviation" && decision.deviation ? (
            <div className="tabular mt-2 text-xs text-[var(--gold)]/90">
              Index play {decision.deviation.label}, basic strategy says{" "}
              {actionLabel(decision.basicAction)}
            </div>
          ) : null}

          <p className="mt-2 text-sm leading-relaxed text-white/70">{decision.reason}</p>
        </div>
      )}
    </section>
  );
}
