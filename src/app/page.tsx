"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { ChipStack, EmptySlot, FaceDownCard, PlayingCard } from "@/components/PlayingCard";

function Stat({
  label,
  value,
  accent,
  flashKey,
}: {
  label: string;
  value: string;
  accent?: string;
  flashKey?: number;
}) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/[0.03] px-5 py-4 backdrop-blur">
      <p className="text-[11px] uppercase tracking-[0.18em] text-neutral-500">{label}</p>
      <p
        key={flashKey}
        className={`count-flash tabular mt-1.5 text-4xl font-bold ${accent ?? "text-neutral-100"}`}
      >
        {value}
      </p>
    </div>
  );
}

function SeatSpot({
  seat,
  risk,
  handNo,
  visibleCards,
  showChips,
}: {
  seat: Seat;
  risk: RiskBreakdown;
  handNo: number;
  visibleCards: number;
  showChips: boolean;
}) {
  const flagged = risk.score >= ALERT_THRESHOLD;
  const warm = risk.score >= 40 && !flagged;
  const cards = seat.currentCards.slice(0, visibleCards);

  return (
    <div
      className={`flex flex-col items-center gap-2.5 rounded-2xl border px-3 py-4 transition-all duration-500 ${
        flagged
          ? "flag-pulse border-rose-400/80 bg-rose-950/40"
          : warm
            ? "border-amber-400/40 bg-amber-950/15"
            : "border-white/10 bg-black/25"
      }`}
    >
      <div className="flex h-[80px] items-start gap-1">
        {cards.length > 0 ? (
          cards.map((c, i) => (
            <PlayingCard key={`${handNo}-${i}`} card={c} size="sm" index={0} />
          ))
        ) : (
          <EmptySlot />
        )}
      </div>

      <div className="h-[62px]">
        {showChips && (
          <ChipStack key={`${handNo}-chips`} amount={seat.currentBet} hot={flagged} />
        )}
      </div>

      <p className="text-sm font-medium tracking-wide text-neutral-200">{seat.label}</p>

      <div className="flex items-baseline gap-1.5">
        <span
          className={`tabular text-4xl font-bold transition-colors duration-500 ${
            flagged ? "text-rose-400" : warm ? "text-amber-400" : "text-neutral-500"
          }`}
        >
          {risk.score}
        </span>
        <span className="text-[10px] uppercase tracking-[0.15em] text-neutral-500">risk</span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${
            flagged ? "bg-rose-500" : warm ? "bg-amber-500" : "bg-neutral-600"
          }`}
          style={{ width: `${risk.score}%` }}
        />
      </div>

      <div className="w-full space-y-0.5 text-[11px] text-neutral-400">
        <div className="flex justify-between">
          <span>correlation</span>
          <span className="tabular">{risk.correlation.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>spread</span>
          <span className="tabular">{(risk.spread * 100).toFixed(0)}%</span>
        </div>
        <div className="flex justify-between">
          <span>hands</span>
          <span className="tabular">{seat.history.length}</span>
        </div>
      </div>
    </div>
  );
}

const DEAL_INTERVAL_MS = 240;

export default function Home() {
  const [table, setTable] = useState<TableState>(() => newTable(4));
  // How many cards of the current round have landed. Cards are dealt around the
  // table one at a time, the way a real dealer pitches them.
  const [dealt, setDealt] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const seatCount = table.seats.length;
  const cardsThisRound = seatCount * 2 + 2;
  const dealing = dealt < cardsThisRound && table.handNumber > 0;

  useEffect(() => {
    if (!dealing) return;
    timer.current = setInterval(() => {
      setDealt((d) => {
        if (d + 1 >= cardsThisRound && timer.current) clearInterval(timer.current);
        return d + 1;
      });
    }, DEAL_INTERVAL_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [dealing, cardsThisRound, table.handNumber]);

  const deal = useCallback(() => {
    setTable((t) => dealRound(t));
    setDealt(0);
  }, []);

  const reset = useCallback(() => {
    setTable(newTable(4));
    setDealt(0);
  }, []);

  /** Deal order: one card to each seat, then the dealer, then a second pass. */
  const cardsVisibleForSeat = (seatIndex: number) => {
    let n = 0;
    for (let round = 0; round < 2; round++) {
      if (dealt > round * (seatCount + 1) + seatIndex) n++;
    }
    return n;
  };
  const dealerCardsVisible = () => {
    let n = 0;
    for (let round = 0; round < 2; round++) {
      if (dealt > round * (seatCount + 1) + seatCount) n++;
    }
    return n;
  };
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
    <main className="min-h-screen px-8 py-6">
      <header className="mb-5 flex items-end justify-between border-b border-white/8 pb-5">
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-lg border-2 text-xl font-bold"
            style={{ borderColor: "var(--gold)", color: "var(--gold)" }}
          >
            H
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Take Back the House</h1>
            <p className="text-sm text-neutral-400">
              Table 7 &middot; live advantage play detection
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={deal}
            disabled={dealing}
            className="rounded-lg px-7 py-3 font-semibold text-neutral-950 shadow-lg transition-transform hover:scale-[1.03] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
            style={{ backgroundColor: "var(--gold)" }}
          >
            {dealing ? "Dealing..." : "Deal hand"}
          </button>
          <button
            onClick={reset}
            className="rounded-lg border border-white/15 px-6 py-3 font-medium text-neutral-300 transition-colors hover:border-white/40"
          >
            New shoe
          </button>
        </div>
      </header>

      {flagged.length > 0 && (
        <div className="banner-in mb-5 flex items-center gap-4 rounded-xl border border-rose-500/70 bg-gradient-to-r from-rose-950/70 to-rose-950/20 px-6 py-4">
          <span className="flex h-3 w-3 shrink-0 rounded-full bg-rose-400 shadow-[0_0_12px_3px_rgba(244,63,94,0.7)]" />
          <div>
            <p className="text-xl font-bold tracking-tight text-rose-200">
              ADVANTAGE PLAY DETECTED &mdash; {flagged.map((s) => s.label).join(", ")}
            </p>
            <p className="text-sm text-rose-400/90">
              Bet sizing tracks the running count. Recommend floor supervisor review.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-[1fr_300px] gap-6">
        <section className="rail rounded-[2.5rem] p-3">
          <div className="felt rounded-[2rem] px-8 pb-7 pt-8">
            <div className="flex flex-col items-center gap-2.5">
              <p className="text-[11px] uppercase tracking-[0.35em] text-emerald-100/60">Dealer</p>
              <div className="flex h-[110px] items-start gap-1.5">
                {dealerUp && dealerCardsVisible() > 0 ? (
                  <>
                    <PlayingCard key={`d-${table.handNumber}`} card={dealerUp} index={0} />
                    {dealerCardsVisible() > 1 && (
                      <FaceDownCard key={`dh-${table.handNumber}`} index={0} />
                    )}
                  </>
                ) : (
                  <div className="flex h-full items-center text-sm text-emerald-100/40">
                    {table.handNumber > 0 ? "" : "press deal to start the shoe"}
                  </div>
                )}
              </div>
              <p className="mt-1 text-[10px] uppercase tracking-[0.25em] text-emerald-100/40">
                Blackjack pays 3 to 2 &middot; dealer stands on all 17
              </p>
            </div>

            <div className="mt-7 grid grid-cols-4 gap-4">
              {table.seats.map((seat, i) => (
                <SeatSpot
                  key={seat.id}
                  seat={seat}
                  risk={risks.get(seat.id)!}
                  handNo={table.handNumber}
                  visibleCards={cardsVisibleForSeat(i)}
                  showChips={table.handNumber > 0}
                />
              ))}
            </div>
          </div>
        </section>

        <aside className="space-y-3">
          <Stat label="Running count" value={String(table.running)} flashKey={table.handNumber} />
          <Stat
            label="True count"
            value={table.true.toFixed(1)}
            accent={table.true >= 2 ? "text-emerald-400" : undefined}
            flashKey={table.handNumber}
          />
          <Stat label="Penetration" value={`${(shoeProgress(table) * 100).toFixed(0)}%`} />
          <Stat label="Hands dealt" value={String(table.handNumber)} />

          <div className="rounded-xl border border-white/8 bg-white/[0.03] p-4">
            <p className="mb-3 text-[11px] uppercase tracking-[0.18em] text-neutral-500">
              Simulation controls
            </p>
            <div className="space-y-2">
              {table.seats.map((seat) => (
                <button
                  key={seat.id}
                  onClick={() => toggleProfile(seat.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                    seat.profile === "counter"
                      ? "border-amber-500/70 bg-amber-950/40 text-amber-300"
                      : "border-white/10 text-neutral-400 hover:border-white/30"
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
