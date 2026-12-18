"use client";

// Profile "Ranked" panel: the account's ladder position — a tier-coloured
// emblem with the division number, the tier/division label, a points bar to
// 100, and a promote/demote hint at the boundaries; or, before that, how far you
// are with the five placement games. Reuses the badge tier art
// (TIER_META) so the five rank tiers look the same as the badge tiers.

import { useEffect, useState } from "react";
import Link from "next/link";
import { IconCheck, IconX } from "@tabler/icons-react";
import {
  getMyRanked,
  inPlacement,
  PLACEMENT_GAMES,
  tierKey,
  tierName,
  type RankedState,
} from "@/lib/ranked";
import { RankEmblem } from "@/components/BadgesShowcase";

// `showCta` renders the "Play Ranked" link (hidden when this panel is already
// shown on the ranked screen itself).
export function RankPanel({ showCta = true }: { showCta?: boolean }) {
  const [rank, setRank] = useState<RankedState | null>(null);

  useEffect(() => {
    let active = true;
    getMyRanked()
      .then((r) => {
        if (active) setRank(r);
      })
      .catch(() => {
        /* non-critical */
      });
    return () => {
      active = false;
    };
  }, []);

  if (!rank) return null;

  const placing = inPlacement(rank);
  const pts = Math.round(rank.points);
  const isApex = rank.tierIndex === 4 && rank.division === 1;
  const isFloor = rank.tierIndex === 0 && rank.division === 3;
  const atTop = rank.points >= 100;
  const atBottom = rank.points <= 0;

  return (
    <div className="rounded-xl border border-gold/60 bg-home-bg/40 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gold">Ranked</h2>
        <span className="text-xs text-cream/60">
          {rank.wins}/{rank.games} wins
        </span>
      </div>

      {placing ? (
        <Placement games={rank.games} wins={rank.wins} />
      ) : (
        <>
          <div className="mt-3 flex items-center gap-3">
            <RankEmblem tier={tierKey(rank.tierIndex)} division={rank.division} sizeClass="h-20 w-20" />
            <div className="min-w-0">
              <p className="text-lg font-semibold text-cream">
                {tierName(rank.tierIndex)}
              </p>
              <p className="text-sm text-cream/70">Division {rank.division}</p>
            </div>
          </div>

          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-cream/15">
              <div
                className="h-full rounded-full bg-gold"
                style={{
                  width: `${Math.max(0, Math.min(100, pts))}%`,
                  transition: "width 300ms ease",
                }}
              />
            </div>
            <div className="mt-1 flex justify-between text-xs text-cream/60">
              <span>{pts}/100 points</span>
              {atTop && !isApex && <span className="text-gold">Win to promote</span>}
              {atBottom && !isFloor && (
                <span className="text-red-300">A loss demotes</span>
              )}
              {isApex && atTop && <span className="text-gold">Peak rank</span>}
            </div>
          </div>
        </>
      )}

      {showCta && (
        <Link
          href="/ranked"
          className="mt-3 block rounded-lg bg-gold px-4 py-2 text-center text-sm font-semibold text-home-bg transition-opacity hover:opacity-90"
        >
          Play Ranked
        </Link>
      )}
    </div>
  );
}

// One coin per placement game: the wins first, then the losses, then what's left
// (only the totals are kept, not the order they came in).
function Placement({ games, wins }: { games: number; wins: number }) {
  return (
    <div className="mt-3">
      <p className="text-lg font-semibold text-cream">No rank yet</p>
      <p className="text-sm text-cream/70">
        Play {PLACEMENT_GAMES} placement games to get one. The more you win, the higher you start.
      </p>
      <div
        role="img"
        aria-label={`${games} of ${PLACEMENT_GAMES} placement games played, ${wins} won`}
        className="mt-3 flex items-center gap-2"
      >
        {Array.from({ length: PLACEMENT_GAMES }, (_, i) => (
          <span
            key={i}
            className={
              "flex h-9 w-9 items-center justify-center rounded-full border-2 " +
              (i < wins
                ? "border-gold bg-gold text-home-bg"
                : i < games
                  ? "border-red-300/60 bg-black/20 text-red-300"
                  : "border-dashed border-cream/30")
            }
          >
            {i < wins ? <IconCheck size={18} aria-hidden /> : i < games ? <IconX size={18} aria-hidden /> : null}
          </span>
        ))}
        <span className="ml-1 text-xs text-cream/60">
          {games} of {PLACEMENT_GAMES} played
        </span>
      </div>
    </div>
  );
}
