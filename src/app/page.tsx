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
import { ChipStack, FaceDownCard, PlayingCard } from "@/components/PlayingCard";

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900 px-5 py-4">
      <p className="text-xs uppercase tracking-widest text-neutral-500">{label}</p>
      <p className={`mt-1 text-4xl font-bold tabular-nums ${accent ?? "text-neutral-100"}`}>
        {value}
      </p>
    </div>
  );
}

function SeatSpot({ seat, risk }: { seat: Seat; risk: RiskBreakdown }) {
  const flagged = risk.score >= ALERT_THRESHOLD;
  const warm = risk.score >= 40 && !flagged;

  return (
    <div
      className={`flex flex-col items-center gap-2 rounded-xl border-2 px-4 py-4 transition-colors ${
        flagged
          ? "border-rose-500 bg-rose-950/50"
          : warm
            ? "border-amber-600/60 bg-amber-950/20"
            : "border-white/10 bg-black/20"
      }`}
    >
      <div className="flex h-20 gap-1">
        {seat.currentCards.length > 0 ? (
          seat.currentCards.map((c, i) => <PlayingCard key={i} card={c} size="sm" />)
        ) : (
          <div className="flex h-14 w-10 items-center justify-center rounded-md border border-dashed border-white/20" />
        )}
      </div>

      <ChipStack amount={seat.currentBet} />

      <p className="text-sm font-medium text-neutral-300">{seat.label}</p>

      <div className="flex items-baseline gap-2">
        <span
          className={`text-3xl font-bold tabular-nums ${
            flagged ? "text-rose-400" : warm ? "text-amber-400" : "text-neutral-500"
          }`}
        >
          {risk.score}
        </span>
        <span className="text-xs uppercase tracking-wide text-neutral-500">risk</span>
      </div>

      <div className="w-full space-y-0.5 text-xs text-neutral-400">
        <div className="flex justify-between">
          <span>corr</span>
          <span className="tabular-nums">{risk.correlation.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>spread</span>
          <span className="tabular-nums">{(risk.spread * 100).toFixed(0)}%</span>
        </div>
        <div className="flex justify-between">
          <span>hands</span>
          <span className="tabular-nums">{seat.history.length}</span>
        </div>
      </div>

      {flagged && (
        <p className="w-full rounded bg-rose-900/70 px-2 py-1 text-center text-xs font-semibold uppercase tracking-wide text-rose-200">
          Flagged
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
    <main className="min-h-screen bg-neutral-950 px-8 py-6 text-neutral-100">
      <header className="mb-6 flex items-end justify-between border-b border-neutral-800 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded border-2 border-amber-400 text-lg font-bold text-amber-400">
            H
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Take Back the House</h1>
            <p className="text-sm text-neutral-400">Table 7 &middot; live advantage play detection</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={deal}
            className="rounded bg-amber-400 px-6 py-3 font-semibold text-neutral-950 transition-colors hover:bg-amber-300"
          >
            Deal hand
          </button>
          <button
            onClick={reset}
            className="rounded border border-neutral-700 px-6 py-3 font-medium text-neutral-300 transition-colors hover:border-neutral-500"
          >
            New shoe
          </button>
        </div>
      </header>

      {flagged.length > 0 && (
        <div className="mb-6 rounded-lg border-2 border-rose-500 bg-rose-950/40 px-6 py-4">
          <p className="text-2xl font-bold tracking-tight text-rose-300">
            ADVANTAGE PLAY DETECTED &mdash; {flagged.map((s) => s.label).join(", ")}
          </p>
          <p className="mt-1 text-rose-400">
            Bet sizing tracks the running count. Recommend floor supervisor review.
          </p>
        </div>
      )}

      <div className="grid grid-cols-[1fr_320px] gap-6">
        <section
          className="rounded-2xl border-8 border-amber-950/80 p-8 shadow-2xl"
          style={{
            background: "radial-gradient(ellipse at 50% 0%, #15803d 0%, #14532d 55%, #052e16 100%)",
          }}
        >
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs uppercase tracking-[0.3em] text-emerald-200/70">Dealer</p>
            <div className="flex h-20 gap-1">
              {dealerUp ? (
                <>
                  <PlayingCard card={dealerUp} />
                  <FaceDownCard />
                </>
              ) : (
                <div className="flex items-center text-sm text-emerald-200/50">
                  waiting for first hand
                </div>
              )}
            </div>
            <p className="mt-1 text-xs uppercase tracking-widest text-emerald-200/50">
              Blackjack pays 3 to 2 &middot; dealer stands on all 17
            </p>
          </div>

          <div className="mt-8 grid grid-cols-4 gap-4">
            {table.seats.map((seat) => (
              <SeatSpot key={seat.id} seat={seat} risk={risks.get(seat.id)!} />
            ))}
          </div>
        </section>

        <aside className="space-y-4">
          <Stat label="Running count" value={String(table.running)} />
          <Stat
            label="True count"
            value={table.true.toFixed(1)}
            accent={table.true >= 2 ? "text-emerald-400" : undefined}
          />
          <Stat label="Penetration" value={`${(shoeProgress(table) * 100).toFixed(0)}%`} />
          <Stat label="Hands dealt" value={String(table.handNumber)} />

          <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4">
            <p className="mb-3 text-xs uppercase tracking-widest text-neutral-500">
              Simulation controls
            </p>
            <div className="space-y-2">
              {table.seats.map((seat) => (
                <button
                  key={seat.id}
                  onClick={() => toggleProfile(seat.id)}
                  className={`w-full rounded border px-3 py-2 text-left text-sm transition-colors ${
                    seat.profile === "counter"
                      ? "border-amber-600 bg-amber-950/40 text-amber-300"
                      : "border-neutral-700 text-neutral-400 hover:border-neutral-500"
                  }`}
                >
                  {seat.label}: {seat.profile === "counter" ? "counter" : "normal"}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
