"use client";

// Everything that shows a player's place on the ranked ladder (2026-12-18):
//   RankStatus    icon + name + how far you are: the points bar to the next
//                 rank, or the placement games while there is no rank yet.
//   RankPanel     RankStatus in a plaque. The Play screen while Ranked is
//                 picked, and /ranked.
//   ProfileRanks  the profile's two boxes: current rank (with the bar) and the
//                 highest rank ever (never with a bar).

import { useEffect, useState } from "react";
import {
  currentRank,
  getRankedFor,
  nextRank,
  PLACEMENT_GAMES,
  rankLabel,
  type RankedState,
} from "@/lib/ranked";
import { RankIcon } from "@/components/RankIcon";
import { CornerFrame, PlaqueLayers, heading, nightPlaqueStyle } from "@/components/ui/royal";

const TRACK = "block overflow-hidden rounded-full border border-gold/40 bg-black/40";

// The bar alone: points out of 100, or one part per placement game (won = gold,
// lost = red, still to play = empty).
export function RankBar({ rank, className = "h-3" }: { rank: RankedState; className?: string }) {
  if (!currentRank(rank)) {
    return (
      <span aria-hidden className="flex gap-1">
        {Array.from({ length: PLACEMENT_GAMES }, (_, i) => (
          <span
            key={i}
            className={`${TRACK} flex-1 ${className}`}
            style={i < rank.wins ? { background: GOLD } : i < rank.games ? { background: "#a2453f" } : undefined}
          />
        ))}
      </span>
    );
  }
  return (
    <span aria-hidden className={`${TRACK} ${className}`}>
      <span
        className="block h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.max(0, Math.min(100, rank.points))}%`, background: GOLD }}
      />
    </span>
  );
}
const GOLD = "linear-gradient(180deg, #ffdf6b 0%, #e3b510 55%, #b98d0a 100%)";

// What the bar says, in words.
export function rankProgressText(rank: RankedState): string {
  return currentRank(rank)
    ? `${rank.points} / 100 points`
    : `${rank.games} of ${PLACEMENT_GAMES} placement games${rank.games > 0 ? `, ${rank.wins} won` : ""}`;
}

// Only spans, so it can sit inside a button. `own` adds the hints meant for the
// player themself; `showNext` the next rank's icon at the end of the bar.
export function RankStatus({
  rank,
  own = false,
  showNext = false,
  iconClass = "h-20 w-20",
  hintClass = "",
}: {
  rank: RankedState;
  own?: boolean;
  showNext?: boolean;
  iconClass?: string;
  hintClass?: string;
}) {
  const now = currentRank(rank);
  const next = now && nextRank(now);
  const hint = !own
    ? null
    : !now
      ? "Play them all to get your rank. The more you win, the higher you start."
      : rank.points >= 100 && next
        ? `Win your next ranked game to reach ${rankLabel(next)}.`
        : rank.points <= 0 && !(now.tierIndex === 0 && now.division === 3)
          ? "Lose your next ranked game and you drop a rank."
          : null;
  return (
    <span className="flex items-center gap-3 sm:gap-4">
      <RankIcon rank={now} className={iconClass} />
      <span className="block min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className={`text-lg font-semibold leading-tight text-cream sm:text-xl ${heading}`}>
            {now ? rankLabel(now) : "No rank yet"}
          </span>
          <span className="text-xs tabular-nums text-cream/75 sm:text-sm">{rankProgressText(rank)}</span>
        </span>
        <span className="mt-1.5 block">
          <RankBar rank={rank} />
        </span>
        {hint && (
          <span className={`mt-1.5 block text-[11px] leading-snug text-cream/65 sm:text-xs ${hintClass}`}>{hint}</span>
        )}
      </span>
      {showNext && next && (
        <span className="flex shrink-0 flex-col items-center">
          <span className="text-[9px] font-semibold uppercase tracking-widest text-cream/55">Next</span>
          <RankIcon rank={next} className="h-10 w-10 opacity-60 sm:h-11 sm:w-11 lg:[@media(max-height:650px)]:h-8 lg:[@media(max-height:650px)]:w-8" />
        </span>
      )}
    </span>
  );
}

// Your own rank as one slim plaque. Slimmer still, without the hint, on a low PC
// window: the Play screen has to fit it without scrolling.
export function RankPanel({ rank }: { rank: RankedState }) {
  return (
    <div
      className="relative overflow-hidden rounded-xl border-2 border-gold/45 px-3 py-2 text-left sm:px-5 lg:[@media(max-height:650px)]:py-0.5"
      style={nightPlaqueStyle()}
    >
      <PlaqueLayers wood={false} />
      <CornerFrame />
      <div className="relative">
        <RankStatus
          rank={rank}
          own
          showNext
          iconClass="h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem] lg:[@media(max-height:650px)]:h-12 lg:[@media(max-height:650px)]:w-12"
          hintClass="lg:[@media(max-height:650px)]:hidden"
        />
      </div>
    </div>
  );
}

const PROFILE_BOX = "rounded-2xl border border-gold/20 bg-[#14132e]/75 p-4 backdrop-blur-sm";

// On a profile, yours or someone else's: the rank now, with how far into it, and
// the highest rank ever, which is only the rank itself.
export function ProfileRanks({ userId, own }: { userId: string; own: boolean }) {
  const [loaded, setLoaded] = useState<{ userId: string; rank: RankedState | null } | null>(null);
  useEffect(() => {
    let active = true;
    getRankedFor(userId)
      .then((rank) => active && setLoaded({ userId, rank }))
      .catch(() => active && setLoaded({ userId, rank: null }));
    return () => {
      active = false;
    };
  }, [userId]);

  const ready = loaded?.userId === userId;
  const rank = ready ? loaded.rank : null;
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className={PROFILE_BOX}>
        <h2 className="text-lg font-semibold text-gold">Current rank</h2>
        <div className="mt-2 flex min-h-20 items-center sm:min-h-24">
          {rank ? (
            <div className="w-full">
              <RankStatus rank={rank} own={own} iconClass="h-20 w-20 sm:h-24 sm:w-24" />
            </div>
          ) : (
            <Pending failed={ready} />
          )}
        </div>
      </section>
      <section className={PROFILE_BOX}>
        <h2 className="text-lg font-semibold text-gold">Highest rank ever</h2>
        <div className="mt-2 flex min-h-20 items-center gap-3 sm:min-h-24 sm:gap-4">
          {rank ? (
            <>
              <RankIcon rank={rank.peak} className="h-20 w-20 sm:h-24 sm:w-24" />
              <span className={`min-w-0 text-lg font-semibold leading-tight text-cream sm:text-xl ${heading}`}>
                {rank.peak ? rankLabel(rank.peak) : "None yet"}
              </span>
            </>
          ) : (
            <Pending failed={ready} />
          )}
        </div>
      </section>
    </div>
  );
}

function Pending({ failed }: { failed: boolean }) {
  return <p className="text-sm text-cream/55">{failed ? "Couldn’t load the rank." : "Loading…"}</p>;
}
