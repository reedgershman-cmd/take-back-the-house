"use client";

/**
 * The trainer's input surface: an always-focused text field for typing card
 * codes fast, plus a tap-friendly rank grid for anyone who would rather not
 * type on stage.
 */

import { useEffect, useRef, useState } from "react";
import type { Card, Rank, Suit } from "@/lib/engine";
import { RANKS, SUITS, formatCard, parseCard, suitGlyph, suitIsRed } from "@/lib/engine";

export type EntryTarget = "player" | "dealer";

interface CardEntryProps {
  target: EntryTarget;
  onTargetChange: (target: EntryTarget) => void;
  onAdd: (card: Card) => void;
  /** Remove the most recently entered card. */
  onUndo: () => void;
  /** Clear both hands and start the next hand on the same shoe. */
  onNextHand: () => void;
  /** True once the dealer upcard has been entered, which changes the default target hint. */
  hasDealerUp: boolean;
}

const TARGETS: { key: EntryTarget; label: string }[] = [
  { key: "player", label: "To player" },
  { key: "dealer", label: "To dealer" },
];

export default function CardEntry({
  target,
  onTargetChange,
  onAdd,
  onUndo,
  onNextHand,
  hasDealerUp,
}: CardEntryProps) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [suit, setSuit] = useState<Suit>("S");
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep the caret in the field: the learner should never have to click to
  // resume typing after tapping a button.
  useEffect(() => {
    const focus = () => inputRef.current?.focus();
    focus();
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, []);

  const preview = text.trim().length > 0 ? parseCard(text) : null;

  function commit(raw: string) {
    const card = parseCard(raw);
    if (!card) {
      setError(`Cannot read "${raw.trim()}". Try A, 10, 10h, td, ks.`);
      return;
    }
    onAdd(card);
    setText("");
    setError(null);
  }

  function quickPick(rank: Rank) {
    onAdd({ rank, suit });
    setText("");
    setError(null);
    inputRef.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (text.trim().length === 0) return;
      commit(text);
      return;
    }
    if (e.key === "Backspace" && text.length === 0) {
      e.preventDefault();
      onUndo();
      setError(null);
      return;
    }
    if ((e.key === "n" || e.key === "N") && text.length === 0) {
      e.preventDefault();
      onNextHand();
      setError(null);
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/60">
          Deal a card
        </h2>
        <div className="flex gap-1 rounded-lg bg-black/40 p-1">
          {TARGETS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                onTargetChange(t.key);
                inputRef.current?.focus();
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                target === t.key
                  ? "bg-[var(--gold)] text-black"
                  : "text-white/60 hover:bg-white/10 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            // Refocus on the next tick so button clicks still register.
            window.setTimeout(() => inputRef.current?.focus(), 0);
          }}
          spellCheck={false}
          autoComplete="off"
          aria-label="Card code"
          placeholder="Type a card, then Enter"
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/50 px-4 py-3 font-mono text-xl tracking-wide text-white outline-none placeholder:text-white/25 focus:border-[var(--gold)]"
        />
        <div className="tabular flex min-w-[9rem] items-center gap-2 text-sm">
          {preview ? (
            <>
              <span className="text-white/45">Adds</span>
              <span
                className={`font-mono text-lg font-bold ${
                  suitIsRed(preview.suit) ? "text-rose-400" : "text-white"
                }`}
              >
                {formatCard(preview)}
              </span>
              <span className="text-white/45">to {target}</span>
            </>
          ) : (
            <span className="text-white/30">Next card goes to the {target}</span>
          )}
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-rose-400">
          {error}
        </p>
      ) : (
        <p className="mt-2 text-xs text-white/35">
          Enter adds. Backspace on an empty box undoes. Press n for the next hand.
          {hasDealerUp ? " Dealer upcard is set, so cards go to the player." : ""}
        </p>
      )}

      <div className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-[0.16em] text-white/40">Tap a rank</span>
          <div className="flex gap-1">
            {SUITS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSuit(s)}
                aria-label={`Suit ${suitGlyph(s)}`}
                className={`h-7 w-7 rounded-md border text-base leading-none transition ${
                  suit === s
                    ? "border-[var(--gold)] bg-white text-black"
                    : "border-white/15 bg-black/40 text-white/50 hover:text-white"
                } ${suit === s && suitIsRed(s) ? "text-[#c8102e]" : ""}`}
              >
                {suitGlyph(s)}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(13,minmax(0,1fr))]">
          {RANKS.map((rank) => (
            <button
              key={rank}
              type="button"
              onClick={() => quickPick(rank)}
              className="tabular rounded-lg border border-white/10 bg-white/[0.06] py-2.5 text-sm font-bold text-white transition hover:border-[var(--gold)] hover:bg-[var(--gold)] hover:text-black active:scale-95"
            >
              {rank}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
