import { Card } from "@/lib/blackjack";

const SUIT_GLYPH: Record<string, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };

export function PlayingCard({ card, size = "md" }: { card: Card; size?: "sm" | "md" }) {
  const red = card.suit === "H" || card.suit === "D";
  const dims = size === "sm" ? "h-14 w-10 text-sm" : "h-20 w-14 text-lg";
  return (
    <div
      className={`${dims} relative flex flex-col justify-between rounded-md border border-neutral-300 bg-neutral-50 p-1 font-semibold shadow-md ${
        red ? "text-rose-600" : "text-neutral-900"
      }`}
    >
      <span className="leading-none">{card.rank}</span>
      <span className="self-center text-xl leading-none">{SUIT_GLYPH[card.suit]}</span>
      <span className="rotate-180 self-end leading-none">{card.rank}</span>
    </div>
  );
}

export function FaceDownCard({ size = "md" }: { size?: "sm" | "md" }) {
  const dims = size === "sm" ? "h-14 w-10" : "h-20 w-14";
  return (
    <div
      className={`${dims} rounded-md border border-neutral-700 shadow-md`}
      style={{
        backgroundColor: "#7f1d1d",
        backgroundImage:
          "repeating-linear-gradient(45deg, rgba(255,255,255,0.08) 0 4px, transparent 4px 8px)",
      }}
    />
  );
}

export function ChipStack({ amount }: { amount: number }) {
  if (amount <= 0) return null;
  const chips = Math.min(6, Math.max(1, Math.round(amount / 50)));
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative h-8 w-9">
        {Array.from({ length: chips }).map((_, i) => (
          <div
            key={i}
            className="absolute left-0 h-3 w-9 rounded-full border-2 border-neutral-100/80 shadow"
            style={{
              bottom: i * 4,
              backgroundColor: i % 2 === 0 ? "#b91c1c" : "#1e3a8a",
            }}
          />
        ))}
      </div>
      <span className="text-sm font-semibold tabular-nums text-amber-200">${amount}</span>
    </div>
  );
}
