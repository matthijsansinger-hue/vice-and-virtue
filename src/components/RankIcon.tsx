// The rank icons (Matthijs's art, 2026-12-18): one picture per tier and
// division, public/ranks/<tier>-<division>.webp. The division isn't written on
// it; the richer the medal, the higher (Division 1 is the richest). All are on
// the same square canvas with the same sort of size, so they line up in a list.
// Without a rank: a dashed coin with a question mark.

import { rankLabel, tierKey, type Rank } from "@/lib/ranked";

const RANK_ART_V = 1; // bump when the pictures change

export function rankIconSrc(rank: Rank): string {
  return `/ranks/${tierKey(rank.tierIndex)}-${Math.max(1, Math.min(3, rank.division))}.webp?v=${RANK_ART_V}`;
}

export function RankIcon({ rank, className = "h-16 w-16" }: { rank: Rank | null; className?: string }) {
  if (!rank) {
    return (
      <span
        role="img"
        aria-label="No rank yet"
        className={`relative block shrink-0 [container-type:inline-size] ${className}`}
      >
        <span className="absolute inset-[9%] flex items-center justify-center rounded-full border-2 border-dashed border-cream/35 bg-black/25 text-[42cqw] font-bold leading-none text-cream/50">
          ?
        </span>
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={rankIconSrc(rank)}
      alt={rankLabel(rank)}
      title={rankLabel(rank)}
      draggable={false}
      className={`shrink-0 select-none object-contain ${className}`}
    />
  );
}
