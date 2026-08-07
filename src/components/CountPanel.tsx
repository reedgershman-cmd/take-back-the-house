"use client";

/** Live Hi-Lo state for the shoe: running count, true count, penetration. */

import type { ShoeState } from "@/lib/engine";
import { insuranceCall } from "@/lib/engine";

interface CountPanelProps {
  shoe: ShoeState;
}

function trueCountTone(tc: number): string {
  if (tc >= 2) return "text-emerald-400";
  if (tc <= -2) return "text-rose-400";
  return "text-white";
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

export default function CountPanel({ shoe }: CountPanelProps) {
  const pen = Math.min(1, Math.max(0, shoe.penetration));
  const insurance = insuranceCall(shoe.trueCount);

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/60">Count</h2>
        {insurance ? (
          <span className="rounded-full border border-[var(--gold)] bg-[var(--gold)]/15 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[var(--gold)]">
            Take insurance
          </span>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-black/40 p-3">
          <div className="text-[0.65rem] uppercase tracking-[0.16em] text-white/40">Running</div>
          <div className="tabular mt-1 text-3xl font-bold text-white">{signed(shoe.running)}</div>
        </div>
        <div className="rounded-xl bg-black/40 p-3">
          <div className="text-[0.65rem] uppercase tracking-[0.16em] text-white/40">True count</div>
          <div className={`tabular mt-1 text-3xl font-bold ${trueCountTone(shoe.trueCount)}`}>
            {shoe.trueCount > 0 ? "+" : ""}
            {shoe.trueCount.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="mt-3 flex justify-between text-sm">
        <span className="text-white/45">Decks remaining</span>
        <span className="tabular font-semibold text-white">{shoe.decksRemaining.toFixed(2)}</span>
      </div>
      <div className="mt-1 flex justify-between text-sm">
        <span className="text-white/45">Cards seen</span>
        <span className="tabular font-semibold text-white">
          {shoe.cardsSeen} of {shoe.cardsTotal}
        </span>
      </div>

      <div className="mt-3">
        <div className="flex justify-between text-xs text-white/45">
          <span>Penetration</span>
          <span className="tabular">{(pen * 100).toFixed(1)}%</span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-black/50">
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,var(--felt-light),var(--gold))] transition-[width] duration-300"
            style={{ width: `${pen * 100}%` }}
          />
        </div>
      </div>
    </section>
  );
}
