"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getLeaderboard, type LeaderboardEntry } from "@/lib/leaderboard";
import { tierKey, tierName } from "@/lib/ranked";
import { RankEmblem } from "./BadgesShowcase";
import { ShowcaseBadges } from "./ShowcaseBadges";
import { CharacterAvatar } from "./CharacterAvatar";
import { bannerBg, nameColorStyle, bannerTextLight } from "@/lib/levelColors";

// Gold / silver / bronze styling for the top three spots (rank coin + border).
const MEDALS = [
  {
    rankBg: "linear-gradient(135deg,#f8e08a,#d9a521)",
    rankText: "#4e3624",
    border: "#caa015",
  },
  {
    rankBg: "linear-gradient(135deg,#eef0f2,#a9adb3)",
    rankText: "#34373b",
    border: "#9aa0a6",
  },
  {
    rankBg: "linear-gradient(135deg,#e3a368,#a9692f)",
    rankText: "#3a2415",
    border: "#b06a2c",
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

// The popup: the 10 highest ranked players (tier, division, points), gold/silver/
// bronze top three, with each player's favourited badges next to their name. `meUserId` highlights the
// viewer's own row.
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
        className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border-2 border-gold bg-home-bg p-3 sm:p-5 text-cream shadow-2xl"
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
            Nobody has played a ranked match yet.
          </p>
        ) : (
          <ol className="mt-4 flex flex-col gap-2">
            {rows.map((r) => {
              const medal = MEDALS[r.place - 1];
              const isMe = !!meUserId && r.user_id === meUserId;
              // The player's equipped banner fills the whole row; no banner →
              // the plain beige default with dark text.
              const customBg = bannerBg(r.banner_color);
              const bg = customBg ?? "var(--color-cream)";
              const lightText = r.banner_color ? bannerTextLight(r.banner_color) : false;
              const fgClass = lightText ? "text-cream" : "text-home-bg";
              const mutedFg = lightText ? "text-cream/65" : "text-home-bg/55";
              const nameStyle =
                nameColorStyle(r.name_color) ??
                (lightText ? { textShadow: "0 1px 3px rgba(0,0,0,.65)" } : undefined);
              return (
                <li key={r.user_id}>
                  <Link
                    href={`/profile/${r.user_id}`}
                    onClick={onClose}
                    className={
                      `flex items-center gap-2 rounded-lg border-2 px-2 py-2 sm:gap-3 sm:px-3 transition-opacity hover:opacity-95 ${fgClass} ` +
                      (isMe ? "ring-2 ring-gold" : "")
                    }
                    style={{
                      background: bg,
                      borderColor: medal ? medal.border : "rgba(227,181,16,0.45)",
                    }}
                  >
                  {/* Place — gold/silver/bronze for the top three */}
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold sm:h-8 sm:w-8"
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

                  {/* Character avatar */}
                  <CharacterAvatar
                    character={r.appearance}
                    initials={r.username.charAt(0).toUpperCase()}
                    className="h-8 w-8 ring-2 ring-gold/40"
                    textClass="text-sm"
                  />

                  {/* Name (in their name color) + featured badges, their rank under it */}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="min-w-0 truncate text-sm font-semibold" style={nameStyle}>
                        {r.username}
                        {isMe && (
                          <span className={`ml-1.5 text-xs font-normal ${mutedFg}`}>(you)</span>
                        )}
                      </span>
                      <ShowcaseBadges ids={r.featured_badges} sizeClass="h-5 w-5 sm:h-7 sm:w-7" />
                    </span>
                    <span className={`block truncate text-xs ${mutedFg}`}>
                      {tierName(r.tierIndex)} &middot; Division {r.division}
                    </span>
                  </span>

                  {/* Points + the rank's emblem */}
                  <span className="shrink-0 text-right leading-tight">
                    <span className="block text-sm font-bold tabular-nums">{r.points}</span>
                    <span className={`block text-xs ${mutedFg}`}>points</span>
                  </span>
                  <RankEmblem tier={tierKey(r.tierIndex)} division={r.division} sizeClass="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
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
