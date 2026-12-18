"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getLeaderboard, type LeaderboardEntry } from "@/lib/leaderboard";
import { PLACEMENT_GAMES, tierKey, tierName } from "@/lib/ranked";
import { RankEmblem } from "./BadgesShowcase";
import { Banner } from "./Banner";
import { NAME_STYLE } from "@/lib/levelColors";

// Gold / silver / bronze place coins for the top three.
const MEDALS = [
  {
    rankBg: "linear-gradient(135deg,#f8e08a,#d9a521)",
    rankText: "#4e3624",
  },
  {
    rankBg: "linear-gradient(135deg,#eef0f2,#a9adb3)",
    rankText: "#34373b",
  },
  {
    rankBg: "linear-gradient(135deg,#e3a368,#a9692f)",
    rankText: "#3a2415",
  },
];

// A small button on the profile that opens the worldwide leaderboard popup.
export function Leaderboard({ meUserId }: { meUserId?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 self-center rounded-lg border border-gold px-5 py-2 text-sm font-semibold text-cream transition-colors hover:bg-cream/10"
      >
        <TrophyIcon />
        Leaderboard
      </button>
      {open && (
        <LeaderboardModal meUserId={meUserId} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

// The popup: the 10 highest ranked players, gold/silver/bronze top three. A row is
// the player's banner, their rank emblem (its art = the tier, its number = the
// division) and their points in brackets. `meUserId` highlights the viewer's own row.
export function LeaderboardModal({
  meUserId,
  onClose,
}: {
  meUserId?: string;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<LeaderboardEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getLeaderboard(10)
      .then((r) => active && setRows(r))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-gold bg-home-bg p-3 text-cream shadow-2xl sm:p-5 lg:max-w-5xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gold">Leaderboard</h2>
            <p className="text-xs text-cream/50">The highest ranked players worldwide.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 text-2xl leading-none text-cream/60 hover:text-cream"
          >
            &times;
          </button>
        </div>

        {failed ? (
          <p className="mt-6 text-center text-sm text-cream/50">
            Couldn&rsquo;t load the leaderboard. Close it and try again.
          </p>
        ) : rows === null ? (
          <p className="mt-6 text-center text-sm text-cream/50">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="mt-6 text-center text-sm text-cream/50">
            Nobody has a rank yet. It takes {PLACEMENT_GAMES} ranked games to get one.
          </p>
        ) : (
          // PC: two columns (1–5, 6–10), so the whole list fits without scrolling.
          <ol className="mt-3 flex flex-col gap-1 lg:grid lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-5 lg:gap-x-6">
            {rows.map((r) => {
              const medal = MEDALS[r.place - 1];
              const isMe = !!meUserId && r.user_id === meUserId;
              // The banner's window sits a little under the middle of its
              // frame; the coin and the rank line up with the window.
              const level = "relative top-[calc(var(--u)*14)] shrink-0";
              return (
                <li key={r.user_id} className="min-w-0">
                  <Link
                    href={`/profile/${r.user_id}`}
                    onClick={onClose}
                    className={
                      "flex items-center gap-1 rounded-xl text-cream transition-[filter] [--u:0.42px] hover:brightness-110 sm:gap-2 sm:px-1 sm:[--u:0.46px] " +
                      (isMe ? "-mx-1.5 bg-gold/15 px-1.5 ring-1 ring-inset ring-gold/60 sm:mx-0" : "")
                    }
                  >
                    {/* Place — gold/silver/bronze for the top three */}
                    <span
                      className={`${level} flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold sm:h-8 sm:w-8 sm:text-sm`}
                      style={
                        medal
                          ? {
                              background: medal.rankBg,
                              color: medal.rankText,
                              boxShadow: "inset 0 1px 2px rgba(0,0,0,0.2)",
                            }
                          : { background: "#4e3624", color: "#ffefc5" }
                      }
                    >
                      {r.place}
                    </span>

                    <span className="min-w-0 flex-1">
                      <Banner
                        name={r.username}
                        note={isMe ? "(you)" : undefined}
                        character={r.appearance}
                        initials={r.username.charAt(0).toUpperCase()}
                        featuredBadges={r.featured_badges}
                        bannerColor={r.banner_color}
                        ornament={r.banner_ornament}
                        className="[--u:inherit]"
                      />
                    </span>

                    {/* The rank's emblem + the points in that rank, in brackets
                        (under the emblem on a phone). The fixed width keeps the
                        emblems under each other ("(5)" vs "(97.5)"). */}
                    <span
                      role="img"
                      aria-label={`${tierName(r.tierIndex)}, Division ${r.division}, ${r.points} points`}
                      className={`${level} flex flex-col items-center sm:flex-row sm:gap-1.5`}
                    >
                      <RankEmblem tier={tierKey(r.tierIndex)} division={r.division} sizeClass="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
                      <span
                        className="w-12 text-center text-xs font-bold tabular-nums sm:text-left sm:text-sm"
                        style={{ textShadow: NAME_STYLE.textShadow }}
                      >
                        ({r.points})
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

function TrophyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 4h10v4a5 5 0 01-10 0V4z" />
      <path d="M7 5H4v1a3 3 0 003 3" />
      <path d="M17 5h3v1a3 3 0 01-3 3" />
      <path d="M12 13v4M9 20h6M10 17h4" />
    </svg>
  );
}
