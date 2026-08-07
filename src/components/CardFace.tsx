"use client";

/** A single rendered playing card: white face, corner ranks, centre pip. */

import type { Card } from "@/lib/engine";
import { suitGlyph, suitIsRed } from "@/lib/engine";

type CardSize = "sm" | "md" | "lg";

interface CardFaceProps {
  card: Card;
  /** Render the back of the card instead of its face. */
  hidden?: boolean;
  size?: CardSize;
}

const SIZES: Record<CardSize, { box: string; corner: string; pip: string }> = {
  sm: { box: "w-12 h-[4.5rem] rounded-md", corner: "text-[0.6rem]", pip: "text-xl" },
  md: { box: "w-16 h-24 rounded-lg", corner: "text-xs", pip: "text-3xl" },
  lg: { box: "w-24 h-36 rounded-xl", corner: "text-base", pip: "text-6xl" },
};

export default function CardFace({ card, hidden = false, size = "md" }: CardFaceProps) {
  const s = SIZES[size];

  if (hidden) {
    return (
      <div
        className={`${s.box} deal-in shrink-0 border border-black/40 bg-[linear-gradient(135deg,#7f1d1d_0%,#450a0a_50%,#7f1d1d_100%)] shadow-[0_6px_18px_rgba(0,0,0,0.55)]`}
        aria-label="Face-down card"
      >
        <div className="m-1.5 h-[calc(100%-0.75rem)] rounded-[inherit] border border-white/25" />
      </div>
    );
  }

  const red = suitIsRed(card.suit);
  const ink = red ? "text-[#c8102e]" : "text-[#12141a]";
  const glyph = suitGlyph(card.suit);

  return (
    <div
      className={`${s.box} deal-in relative shrink-0 select-none border border-black/30 bg-[linear-gradient(160deg,#ffffff_0%,#f4f2ee_100%)] shadow-[0_8px_20px_rgba(0,0,0,0.55)]`}
      aria-label={`${card.rank} of ${glyph}`}
    >
      <div className={`${ink} ${s.corner} absolute left-1 top-1 leading-none font-bold tabular`}>
        <div>{card.rank}</div>
        <div className="text-center">{glyph}</div>
      </div>
      <div className={`${ink} ${s.pip} flex h-full w-full items-center justify-center leading-none`}>
        {glyph}
      </div>
      <div
        className={`${ink} ${s.corner} absolute bottom-1 right-1 rotate-180 leading-none font-bold tabular`}
      >
        <div>{card.rank}</div>
        <div className="text-center">{glyph}</div>
      </div>
    </div>
  );
}
