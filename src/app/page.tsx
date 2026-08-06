"use client";

import { useCallback, useMemo, useState } from "react";
import {
  ALERT_THRESHOLD,
  RiskBreakdown,
  Seat,
  TableState,
  dealRound,
  newTable,
  riskFor,
  shoeProgress,
} from "@/lib/engine";
import { Card } from "@/lib/blackjack";

const SUIT_GLYPH: Record<string, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };

function CardChip({ card }: { card: Card }) {
  const red = card.suit === "H" || card.suit === "D";
  return (
    <span
      className={`inline-flex h-11 w-8 items-center justify-center rounded border border-neutral-700 bg-neutral-900 text-base font-semibold tabular-nums ${
        red ? "text-rose-400" : "text-neutral-100"
      }`}
    >
      {card.rank}
      {SUIT_GLYPH[card.suit]}
    </span>
  );
}

function SeatCard({ seat, risk }: { seat: Seat; risk: RiskBreakdown }) {
  const flagged = risk.score >= ALERT_THRESHOLD;
  return (
    <div
      className={`rounded-lg border p-5 transition-colors ${
        flagged ? "border-rose-500 bg-rose-950/30" : "border-neutral-800 bg-neutral-950"
      }`}
    >
      <div className="flex items-baseline justify-between">
        <h3 className="text-lg font-medium text-neutral-200">{seat.label}</h3>
        <span
          className={`text-3xl font-bold tabular-nums ${
            flagged ? "text-rose-400" : risk.score >= 40 ? "text-amber-400" : "text-neutral-500"
          }`}
        >
          {risk.score}
        </span>
      </div>

      <div className="mt-3 flex gap-1.5">
        {seat.currentCards.length > 0 ? (
          seat.currentCards.map((c, i) => <CardChip key={i} card={c} />)
        ) : (
          <span className="text-sm text-neutral-600">no cards</span>
        )}
      </div>

      <div className="mt-4 space-y-1 text-sm text-neutral-400">
        <div className="flex justify-between">
          <span>Bet</span>
          <span className="tabular-nums text-neutral-200">${seat.currentBet}</span>
        </div>
        <div className="flex justify-between">
          <span>Bet/count correlation</span>
          <span className="tabular-nums">{risk.correlation.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Spread</span>
          <span className="tabular-nums">{(risk.spread * 100).toFixed(0)}%</span>
        </div>
        <div className="flex justify-between">
          <span>Hands</span>
          <span className="tabular-nums">{seat.history.length}</span>
        </div>
      </div>

      {flagged && (
        <p className="mt-4 rounded border border-rose-800 bg-rose-950/60 px-3 py-2 text-sm font-medium text-rose-300">
          Advantage play suspected
        </p>
      )}
    </div>
  );
}

export default function Home() {
  const [table, setTable] = useState<TableState>(() => newTable(4));

  const deal = useCallback(() => setTable((t) => dealRound(t)), []);
  const reset = useCallback(() => setTable(newTable(4)), []);

  const toggleProfile = useCallback((id: number) => {
    setTable((t) => ({
      ...t,
      seats: t.seats.map((s) =>
        s.id === id ? { ...s, profile: s.profile === "counter" ? "normal" : "counter" } : s,
      ),
    }));
  }, []);

  const risks = useMemo(
    () => new Map(table.seats.map((s) => [s.id, riskFor(s)] as const)),
    [table],
  );

  const flagged = table.seats.filter((s) => (risks.get(s.id)?.score ?? 0) >= ALERT_THRESHOLD);
  const dealerUp = table.dealerCards[0];

  return (
    <main className="min-h-screen bg-neutral-950 px-8 py-8 text-neutral-100">
      <header className="mb-8 flex items-end justify-between border-b border-neutral-800 pb-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Take Back the House</h1>
          <p className="mt-1 text-neutral-400">Real-time advantage play detection</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={deal}
            className="rounded bg-neutral-100 px-6 py-3 text-lg font-medium text-neutral-950 transition-colors hover:bg-white"
          >
            Deal hand
          </button>
          <button
            onClick={reset}
            className="rounded border border-neutral-700 px-6 py-3 text-lg font-medium text-neutral-300 transition-colors hover:border-neutral-500"
          >
            New shoe
          </button>
        </div>
      </header>

      {flagged.length > 0 && (
        <div className="mb-8 rounded-lg border-2 border-rose-500 bg-rose-950/40 px-6 py-5">
          <p className="text-2xl font-bold text-rose-300">
            ADVANTAGE PLAY DETECTED &mdash;{" "}
            {flagged.map((s) => s.label).join(", ")}
          </p>
          <p className="mt-1 text-rose-400">
            Bet sizing tracks the count. Recommend floor supervisor review.
          </p>
        </div>
      )}

      <section className="mb-8 grid grid-cols-4 gap-6">
        <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-6">
          <p className="text-sm uppercase tracking-wide text-neutral-500">Running count</p>
          <p className="mt-2 text-5xl font-bold tabular-nums">{table.running}</p>
        </div>
        <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-6">
          <p className="text-sm uppercase tracking-wide text-neutral-500">True count</p>
          <p
            className={`mt-2 text-5xl font-bold tabular-nums ${
              table.true >= 2 ? "text-emerald-400" : ""
            }`}
          >
            {table.true.toFixed(1)}
          </p>
        </div>
        <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-6">
          <p className="text-sm uppercase tracking-wide text-neutral-500">Penetration</p>
          <p className="mt-2 text-5xl font-bold tabular-nums">
            {(shoeProgress(table) * 100).toFixed(0)}%
          </p>
        </div>
        <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-6">
          <p className="text-sm uppercase tracking-wide text-neutral-500">Hands dealt</p>
          <p className="mt-2 text-5xl font-bold tabular-nums">{table.handNumber}</p>
        </div>
      </section>

      <section className="mb-8 rounded-lg border border-neutral-800 bg-neutral-900 p-6">
        <p className="text-sm uppercase tracking-wide text-neutral-500">Dealer</p>
        <div className="mt-3 flex gap-1.5">
          {dealerUp ? (
            <>
              <CardChip card={dealerUp} />
              <span className="inline-flex h-11 w-8 items-center justify-center rounded border border-neutral-700 bg-neutral-800 text-neutral-600">
                ?
              </span>
            </>
          ) : (
            <span className="text-sm text-neutral-600">waiting for first hand</span>
          )}
        </div>
      </section>

      <section className="grid grid-cols-4 gap-6">
        {table.seats.map((seat) => (
          <SeatCard key={seat.id} seat={seat} risk={risks.get(seat.id)!} />
        ))}
      </section>

      <section className="mt-10 border-t border-neutral-800 pt-6">
        <p className="mb-3 text-sm uppercase tracking-wide text-neutral-500">
          Simulation controls
        </p>
        <div className="flex flex-wrap gap-3">
          {table.seats.map((seat) => (
            <button
              key={seat.id}
              onClick={() => toggleProfile(seat.id)}
              className={`rounded border px-4 py-2 text-sm transition-colors ${
                seat.profile === "counter"
                  ? "border-amber-600 bg-amber-950/40 text-amber-300"
                  : "border-neutral-700 text-neutral-400 hover:border-neutral-500"
              }`}
            >
              {seat.label}: {seat.profile === "counter" ? "plays like a counter" : "normal player"}
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
