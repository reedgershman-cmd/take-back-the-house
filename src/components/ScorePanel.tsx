"use client";

/** Session scoreboard: accuracy, streaks, grade, and a per-family breakdown. */

import type { Breakdown, Tally, TrainerSession } from "@/lib/trainer";
import { accuracy, bestStreak, breakdown, currentStreak, grade } from "@/lib/trainer";

interface ScorePanelProps {
  session: TrainerSession;
}

const ROWS: { key: keyof Breakdown; label: string }[] = [
  { key: "hard", label: "Hard totals" },
  { key: "soft", label: "Soft hands" },
  { key: "pairs", label: "Pairs" },
  { key: "deviations", label: "Deviations" },
];

function accentFor(acc: number): string {
  if (acc >= 0.95) return "text-emerald-400";
  if (acc >= 0.85) return "text-[var(--gold)]";
  if (acc >= 0.7) return "text-amber-400";
  return "text-rose-400";
}

function Bar({ tally }: { tally: Tally }) {
  const pct = tally.total === 0 ? 0 : (tally.right / tally.total) * 100;
  return (
    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/50">
      <div
        className="h-full rounded-full bg-[var(--felt-light)] transition-[width] duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export default function ScorePanel({ session }: ScorePanelProps) {
  const acc = accuracy(session);
  const played = session.attempts.length;
  const stats = breakdown(session);

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/60">Score</h2>
        <span className={`text-sm font-bold ${accentFor(acc)}`}>
          {played === 0 ? "No calls yet" : grade(acc)}
        </span>
      </div>

      <div className="mt-3 flex items-end gap-2">
        <span className={`tabular text-5xl font-bold leading-none ${accentFor(acc)}`}>
          {Math.round(acc * 100)}
        </span>
        <span className="pb-1 text-lg font-semibold text-white/40">%</span>
        <span className="tabular pb-1.5 ml-auto text-sm text-white/45">
          {played} {played === 1 ? "call" : "calls"}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-black/40 p-3">
          <div className="text-[0.65rem] uppercase tracking-[0.16em] text-white/40">Streak</div>
          <div className="tabular mt-1 text-2xl font-bold text-white">{currentStreak(session)}</div>
        </div>
        <div className="rounded-xl bg-black/40 p-3">
          <div className="text-[0.65rem] uppercase tracking-[0.16em] text-white/40">Best</div>
          <div className="tabular mt-1 text-2xl font-bold text-[var(--gold)]">
            {bestStreak(session)}
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {ROWS.map((row) => {
          const tally = stats[row.key];
          return (
            <div key={row.key}>
              <div className="flex justify-between text-xs">
                <span className="text-white/50">{row.label}</span>
                <span className="tabular text-white/70">
                  {tally.right}/{tally.total}
                </span>
              </div>
              <Bar tally={tally} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
