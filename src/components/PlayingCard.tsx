import { Card } from "@/lib/blackjack";

const SUIT_GLYPH: Record<string, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };

const PIP_LAYOUT: Record<number, number> = {
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 6,
  7: 7,
  8: 8,
  9: 9,
  10: 10,
};

export function PlayingCard({
  card,
  size = "md",
  index = 0,
  animate = true,
}: {
  card: Card;
  size?: "sm" | "md";
  index?: number;
  animate?: boolean;
}) {
  const red = card.suit === "H" || card.suit === "D";
  const dims = size === "sm" ? "h-[74px] w-[52px] text-[13px]" : "h-[104px] w-[74px] text-base";
  const glyph = SUIT_GLYPH[card.suit];
  const tilt = index % 2 === 0 ? "-2deg" : "2.5deg";

  return (
    <div
      className={`${dims} ${animate ? "deal-in" : ""} relative flex flex-col justify-between rounded-lg border border-neutral-300/80 bg-gradient-to-br from-white to-neutral-100 px-1.5 py-1 font-semibold shadow-[0_6px_14px_rgba(0,0,0,0.45)] ${
        red ? "text-rose-600" : "text-neutral-900"
      }`}
      style={
        {
          animationDelay: `${index * 110}ms`,
          "--tilt": tilt,
          transform: `rotate(${tilt})`,
        } as React.CSSProperties
      }
    >
      <span className="leading-none">
        {card.rank}
        <span className="block text-[0.85em] leading-none">{glyph}</span>
      </span>
      <span className={`self-center leading-none ${size === "sm" ? "text-xl" : "text-3xl"}`}>
        {glyph}
      </span>
      <span className="rotate-180 self-end leading-none">
        {card.rank}
        <span className="block text-[0.85em] leading-none">{glyph}</span>
      </span>
    </div>
  );
}

export function FaceDownCard({ size = "md", index = 0 }: { size?: "sm" | "md"; index?: number }) {
  const dims = size === "sm" ? "h-[74px] w-[52px]" : "h-[104px] w-[74px]";
  return (
    <div
      className={`${dims} deal-in rounded-lg border border-neutral-800 shadow-[0_6px_14px_rgba(0,0,0,0.45)]`}
      style={{
        animationDelay: `${index * 110}ms`,
        backgroundColor: "#8b1a1a",
        backgroundImage:
          "repeating-linear-gradient(45deg, rgba(255,255,255,0.10) 0 5px, transparent 5px 10px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.18) 0 5px, transparent 5px 10px)",
      }}
    />
  );
}

export function EmptySlot({ size = "sm" }: { size?: "sm" | "md" }) {
  const dims = size === "sm" ? "h-[74px] w-[52px]" : "h-[104px] w-[74px]";
  return <div className={`${dims} rounded-lg border border-dashed border-white/15`} />;
}

const CHIP_COLORS = [
  { limit: 500, bg: "#7c3aed", ring: "#ddd6fe" },
  { limit: 100, bg: "#111827", ring: "#9ca3af" },
  { limit: 25, bg: "#15803d", ring: "#bbf7d0" },
  { limit: 5, bg: "#b91c1c", ring: "#fecaca" },
];

function chipColor(amount: number) {
  const found = CHIP_COLORS.find((c) => amount >= c.limit);
  return found ?? CHIP_COLORS[CHIP_COLORS.length - 1];
}

export function ChipStack({ amount, hot }: { amount: number; hot?: boolean }) {
  if (amount <= 0) return null;
  const count = Math.min(8, Math.max(1, Math.round(amount / 50)));
  const { bg, ring } = chipColor(amount);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative h-[38px] w-11">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="chip-drop absolute left-0 h-[13px] w-11 rounded-full"
            style={{
              bottom: i * 4.5,
              backgroundColor: bg,
              border: `2px dashed ${ring}`,
              boxShadow: "0 2px 5px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.25)",
              animationDelay: `${i * 45}ms`,
            }}
          />
        ))}
      </div>
      <span
        className={`tabular text-sm font-bold ${hot ? "text-rose-300" : "text-amber-200"}`}
      >
        ${amount.toLocaleString()}
      </span>
    </div>
  );
}
