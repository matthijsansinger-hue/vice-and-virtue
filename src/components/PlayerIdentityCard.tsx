"use client";

import { IconCrown } from "@tabler/icons-react";
import { AvatarCard, CARD_RATIO } from "./cosmetics/AvatarCard";
import { NameBanner, u } from "./cosmetics/NameBanner";
import { BannerName } from "./cosmetics/BannerName";
import { LevelStar } from "./LevelStar";
import { ShowcaseBadges } from "./ShowcaseBadges";
import { BANNER_RAIL, CARD_BANNER_UNITS, CARD_BANNER_W, CARD_BANNER_Y, CARD_W } from "@/lib/frames";
import type { CharacterConfig } from "@/lib/character";

// One player as their cosmetics show them: the avatar card (the boy or girl
// drawing in their rank ornament's frame), their name banner inside the bottom
// of that frame — the same colour + ornament — and their featured badges under
// the card. Nothing about their role or camp. Static: no hover, no motion. Used
// for the Player Reveal, for you on the Play screen (with your level, and a
// crown as party leader) and as the live preview in the banner customizer.
//
// The width comes from the CSS variable --card-w (set by the parent, so a grid
// can size every card at once); everything inside scales with it, and the whole
// card is CARD_HEIGHT widths tall, whoever it is: the frames, wings and halos
// included, all stay inside that box.
const BADGE = 0.15;
const BADGE_GAP = 0.02;
export const CARD_HEIGHT = CARD_RATIO + BADGE_GAP + BADGE;

const w = (n: number) => `calc(var(--card-w) * ${n})`;

// The banner's unit, as a share of the card's width, and where its box starts.
const UNIT = CARD_BANNER_W / CARD_BANNER_UNITS;
const BANNER_AT = CARD_BANNER_Y / CARD_W - BANNER_RAIL * UNIT;
// On the line, in the banner's art units.
const PAD = 40;
const STAR = 56;
const CROWN = 30;
const GAP = 5;

export function PlayerIdentityCard({
  name,
  character,
  bannerColor,
  ornament,
  featuredBadges,
  level,
  leader = false,
  textClass = "text-2xl",
}: {
  name: string;
  character: CharacterConfig | null;
  bannerColor: string | null | undefined;
  ornament: string | null | undefined;
  featuredBadges?: string[] | null;
  level?: number | null; // the account level, in a star after the name
  leader?: boolean; // party leader: a crown before the name
  textClass?: string; // initials size when there's no character
}) {
  const taken = (level != null ? STAR + GAP : 0) + (leader ? CROWN + GAP : 0);
  return (
    <div className="relative flex flex-col items-center" style={{ width: "var(--card-w)", height: w(CARD_HEIGHT) }}>
      {/* A soft glow under the card lifts it off the night. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-[-6%] top-[8%] bottom-[2%] -z-10 rounded-[40%]"
        style={{ background: "radial-gradient(closest-side, rgba(150,160,255,.16), rgba(150,160,255,0))" }}
      />
      <AvatarCard
        character={character}
        initials={name.slice(0, 2).toUpperCase()}
        color={bannerColor}
        ornament={ornament}
        className="w-full"
        textClass={textClass}
        banner
      />
      <NameBanner
        color={bannerColor}
        ornament={ornament}
        unit={w(UNIT)}
        gems={false}
        pad={PAD}
        className="text-cream"
        style={{
          position: "absolute",
          top: w(BANNER_AT),
          left: w((1 - CARD_BANNER_W) / 2),
          width: w(CARD_BANNER_W),
          minWidth: 0,
        }}
        contentClassName="justify-center gap-[calc(var(--u)*5)]"
      >
        {leader && (
          <span className="flex shrink-0 text-gold drop-shadow-[0_1px_1px_rgba(0,0,0,.9)]" title="Party leader">
            <IconCrown style={{ width: u(CROWN), height: u(CROWN) }} stroke={2.4} aria-label="Party leader" />
          </span>
        )}
        {/* The room for the name is the same in every banner. */}
        <BannerName
          name={name}
          room={u(CARD_BANNER_UNITS - 2 * PAD - taken)}
          one={42}
          two={31}
          className={level != null ? "flex-1 text-center" : "text-center"}
        />
        {level != null && <LevelStar level={level} size={u(STAR)} />}
      </NameBanner>
      <span className="flex items-center justify-center" style={{ height: w(BADGE), marginTop: w(BADGE_GAP) }}>
        <ShowcaseBadges
          ids={featuredBadges}
          sizeClass="h-[calc(var(--card-w)*0.15)] w-[calc(var(--card-w)*0.15)]"
        />
      </span>
    </div>
  );
}
