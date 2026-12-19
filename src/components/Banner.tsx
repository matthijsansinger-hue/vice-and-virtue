"use client";

import type { CSSProperties } from "react";
import { IconCrown } from "@tabler/icons-react";
import { ShowcaseBadges } from "./ShowcaseBadges";
import { LevelStar } from "./LevelStar";
import { featuredBadgeDefs } from "@/lib/badges";
import { CharacterAvatar } from "./CharacterAvatar";
import { NameBanner, u } from "./cosmetics/NameBanner";
import { BannerName } from "./cosmetics/BannerName";
import type { CharacterConfig } from "@/lib/character";

// Widths on the line, in the banner's art units.
const GAP = 12;
const AVATAR = 60;
const CROWN = 36;
const HOST = 118;
const BADGE = 56;
const BADGE_GAP = 6;
const NAME_GAP = 28; // at least this much free after the name, before the badges and level
const STAR = 64;

// The player "banner": their name banner (their rank ornament's frame around
// their banner colour, cosmetics/NameBanner.tsx) holding, on one line, their
// avatar, name, featured badges and account level. Used wherever a player is
// listed: the profile, the lobby, the leaderboard, friends.
//
// Everything inside is sized in the banner's own unit (--u), so one layout
// serves every size: set --u in `className`, e.g. "[--u:0.46px]" for a row
// (86 px high) or "[--u:0.62px]" for the profile. The banner fills its parent's
// width; a frame of 0.46px needs at least ~300 px to hold a full line.
export function Banner({
  name,
  character,
  initials,
  featuredBadges,
  bannerColor,
  ornament,
  level,
  levelProgress,
  avatar = true,
  leader = false,
  note,
  host = false,
  className = "",
  style,
}: {
  name: string;
  character: CharacterConfig | null;
  initials: string;
  featuredBadges?: string[] | null;
  bannerColor: string | null | undefined;
  ornament: string | null | undefined;
  level?: number | null; // the account level, in a star at the end
  levelProgress?: number; // 0–1 toward the next level: a bar under the name
  avatar?: boolean; // false where the player's avatar card is right beside it
  leader?: boolean; // party leader: a crown before the name
  note?: string; // small and quiet, after the name ("(you)")
  host?: boolean; // the lobby's host: a "Host" chip after the name
  className?: string;
  style?: CSSProperties;
}) {
  const bar = level != null && levelProgress != null;
  const badges = featuredBadgeDefs(featuredBadges).length;
  // What the rest of the line takes, in art units: the name gets what's left.
  const taken =
    (avatar ? AVATAR + GAP : 0) +
    (leader ? CROWN + 10 : 0) +
    (host ? HOST + 10 : 0) +
    (badges ? badges * (BADGE + BADGE_GAP) - BADGE_GAP + GAP : 0) +
    (level != null ? STAR + GAP : 0) +
    (badges || level != null ? NAME_GAP - GAP : 0);
  return (
    <NameBanner
      color={bannerColor}
      ornament={ornament}
      className={`w-full text-cream ${className || "[--u:0.46px]"}`}
      style={style}
      contentClassName="gap-[calc(var(--u)*12)] [container-type:inline-size]"
    >
      {avatar && (
        <CharacterAvatar
          character={character}
          initials={initials}
          className="h-[calc(var(--u)*60)] w-[calc(var(--u)*60)] shrink-0 ring-[calc(var(--u)*4)] ring-gold/70"
          textClass="text-[calc(var(--u)*28)]"
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col items-start justify-center">
        <span className="flex w-full min-w-0 items-center gap-[calc(var(--u)*10)]">
          {leader && (
            <span className="flex shrink-0 text-gold drop-shadow-[0_1px_1px_rgba(0,0,0,.9)]" title="Party leader">
              <IconCrown style={{ width: u(CROWN), height: u(CROWN) }} stroke={2.4} aria-label="Party leader" />
            </span>
          )}
          <BannerName
            name={name}
            note={note}
            room={`(100cqw - ${u(taken)})`}
            one={bar ? 32 : 36}
            two={bar ? 25 : 30}
            className="min-w-0 pl-px"
          />
          {host && (
            <span
              className="flex shrink-0 items-center justify-center rounded bg-gold font-semibold uppercase leading-none tracking-wide text-home-bg shadow-[0_0_8px_rgba(227,181,16,.45)]"
              style={{ width: u(HOST), height: u(34), gap: u(8), fontSize: u(22) }}
            >
              <IconCrown style={{ width: u(24), height: u(24) }} aria-hidden /> Host
            </span>
          )}
        </span>
        {bar && (
          // Under the name, up to where the bottom gem stands.
          <span
            className="mt-[calc(var(--u)*5)] block max-w-full overflow-hidden rounded-full bg-black/55 ring-1 ring-black/45"
            style={{ height: u(9), width: `calc(50cqw - ${u(avatar ? 100 : 32)})` }}
          >
            <span
              className="block h-full rounded-full bg-gold"
              style={{ width: `${Math.round(Math.max(0, Math.min(1, levelProgress)) * 100)}%` }}
            />
          </span>
        )}
      </span>
      <ShowcaseBadges
        ids={featuredBadges}
        className="gap-[calc(var(--u)*6)]!"
        sizeClass="h-[calc(var(--u)*56)] w-[calc(var(--u)*56)]"
      />
      {level != null && <LevelStar level={level} size={u(STAR)} />}
    </NameBanner>
  );
}
