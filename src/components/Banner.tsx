"use client";

import { ShowcaseBadges } from "./ShowcaseBadges";
import { LevelStar } from "./LevelStar";
import { CharacterAvatar } from "./CharacterAvatar";
import { BannerOrnament, capRoom } from "./cosmetics/BannerOrnament";
import { NAME_STYLE } from "@/lib/levelColors";
import type { CharacterConfig } from "@/lib/character";

// The player "banner" — a horizontal bar holding the profile icon, the player's
// name and their featured badges (and on the profile the level), on their
// banner colour with their rank ornament (2026-12-18: colour = level,
// ornament = highest rank; components/cosmetics/BannerOrnament.tsx draws the
// layers). The name is always cream. The ornament's end caps stand outside the
// bar, so the bar keeps that room free on both sides — with or without one.
export function Banner({
  name,
  character,
  initials,
  featuredBadges = [],
  bannerColor,
  ornament,
  level,
  levelProgress,
  xpInto,
  xpForNext,
  size = "sm",
  fullWidth = false,
  spread = false,
  levelStar = false,
}: {
  name: string;
  character: CharacterConfig | null;
  initials: string;
  featuredBadges?: string[];
  bannerColor: string | null | undefined;
  ornament: string | null | undefined;
  level?: number;
  levelProgress?: number; // 0–1 toward the next level
  xpInto?: number; // XP earned into the current level (shown on the big size)
  xpForNext?: number; // total XP this level needs for the next one
  size?: "sm" | "lg";
  fullWidth?: boolean; // stretch to the container width (uniform bar, badges right)
  levelStar?: boolean; // show the level inside a 9-pointed star instead of "Level N" text
  // Fill the width, with the room going to the name + level bar and the
  // featured badges at the far end (the profile header, 2026-12-10).
  spread?: boolean;
}) {
  const lg = size === "lg";
  const room = capRoom(lg ? "lg" : "sm");
  const dim = "text-cream/80";
  const avatarBox = lg ? "h-14 w-14" : "h-8 w-8";
  const wide = fullWidth || spread;
  return (
    <span
      className={
        "relative isolate flex min-w-0 items-center rounded-full text-cream " +
        (lg ? "gap-3 py-2 pl-2 pr-5" : "gap-2 py-1 pl-1 pr-3")
      }
      style={{
        marginInline: room,
        ...(wide ? { width: `calc(100% - 2 * ${room})` } : { maxWidth: `calc(100% - 2 * ${room})` }),
      }}
    >
      <BannerOrnament color={bannerColor} ornament={ornament} cap={lg ? "lg" : "sm"} />
      <CharacterAvatar
        character={character}
        initials={initials}
        className={`${avatarBox} ring-2 ring-gold/50`}
        textClass={lg ? "text-lg" : "text-xs"}
      />
      <span className={"flex min-w-0 flex-col items-start leading-tight" + (spread ? " flex-1" : "")}>
        <span
          className={"truncate font-semibold " + (lg ? "max-w-[18rem] text-lg" : "max-w-[14rem] text-sm")}
          style={NAME_STYLE}
        >
          {name}
        </span>
        {level != null && (
          <span className={"flex flex-col gap-0.5 " + (lg ? "mt-1" : "mt-0.5") + (spread ? " w-full" : "")}>
            <span className={"flex items-center gap-1.5" + (spread ? " w-full" : "")}>
              {levelStar ? (
                <LevelStar level={level} size={lg ? 34 : 22} />
              ) : (
                <span className={`font-semibold leading-none ${dim} ${lg ? "text-xs" : "text-[10px]"}`}>
                  {lg ? `Level ${level}` : level}
                </span>
              )}
              <span
                className={`overflow-hidden rounded-full bg-black/35 ring-1 ring-black/20 ${lg ? "h-2.5" : "h-1.5"} ${spread ? "min-w-16 flex-1" : lg ? "w-36" : "w-14"}`}
              >
                <span
                  className="block h-full rounded-full bg-gold"
                  style={{ width: `${Math.round(Math.max(0, Math.min(1, levelProgress ?? 0)) * 100)}%` }}
                />
              </span>
            </span>
            {lg && xpInto != null && xpForNext != null && (
              <span className={`text-[11px] leading-none ${dim}`} style={{ textShadow: NAME_STYLE.textShadow }}>
                {xpInto.toLocaleString()} / {xpForNext.toLocaleString()} XP to level {level + 1}
              </span>
            )}
          </span>
        )}
      </span>
      {featuredBadges.length > 0 && (
        <span className={"flex shrink-0 " + (spread ? "ml-auto pl-3" : lg ? "ml-1" : "ml-0.5")}>
          <ShowcaseBadges ids={featuredBadges} sizeClass={lg ? "h-9 w-9" : "h-6 w-6"} />
        </span>
      )}
    </span>
  );
}
