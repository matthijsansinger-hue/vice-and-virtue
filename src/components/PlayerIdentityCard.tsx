"use client";

import { IconCrown } from "@tabler/icons-react";
import { AvatarCard } from "./cosmetics/AvatarCard";
import { NameBanner, u } from "./cosmetics/NameBanner";
import { BannerName } from "./cosmetics/BannerName";
import { LevelStar } from "./LevelStar";
import { featuredBadgeDefs } from "@/lib/badges";
import { ShowcaseBadges } from "./ShowcaseBadges";
import { BANNER_H, BANNER_MID, CARD_BANNER_UNITS, CARD_BANNER_W, CARD_BANNER_Y, CARD_W } from "@/lib/frames";
import type { CharacterConfig } from "@/lib/character";

// One player as their cosmetics show them: the avatar card (the boy or girl
// drawing in their rank ornament's frame) with their name banner — the same
// colour + ornament, holding their name and featured badges — across the middle
// of the frame's bottom edge. Nothing about their role or camp. Static: no hover, no motion. Used
// for the Player Reveal, for you on the Play screen (with your level, and a
// crown as party leader) and as the live preview in the banner customizer.
//
// The width comes from the CSS variable --card-w (set by the parent, so a grid
// can size every card at once); everything inside scales with it, and the whole
// card is CARD_HEIGHT widths tall, whoever it is: the frames, wings and halos
// included, all stay inside that box.
const w = (n: number) => `calc(var(--card-w) * ${n})`;

// The banner's unit, as a share of the card's width, and where its box starts.
const UNIT = CARD_BANNER_W / CARD_BANNER_UNITS;
const BANNER_AT = CARD_BANNER_Y / CARD_W - BANNER_MID * UNIT;
export const CARD_HEIGHT = BANNER_AT + BANNER_H * UNIT;
// On the line, in the banner's art units.
const PAD = 36;
const BADGE = 44;
const BADGE_GAP = 7; // a badge's wings reach a little outside its box
const STAR = 48;
const CROWN = 26;
const GAP = 6;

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
  level?: number | null; // the account level, in a star at the end
  leader?: boolean; // party leader: a crown before the name
  textClass?: string; // initials size when there's no character
}) {
  const badges = featuredBadgeDefs(featuredBadges).length;
  // What the rest of the line takes: the name gets what's left.
  const taken =
    (badges ? badges * (BADGE + BADGE_GAP) - 1 + GAP : 0) +
    (level != null ? STAR + GAP : 0) +
    (leader ? CROWN + GAP : 0);
  return (
    <div className="relative" style={{ width: "var(--card-w)", height: w(CARD_HEIGHT) }}>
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
      />
      <NameBanner
        color={bannerColor}
        ornament={ornament}
        unit={w(UNIT)}
        crest={false}
        pad={PAD}
        className="text-cream"
        style={{
          position: "absolute",
          top: w(BANNER_AT),
          left: w((1 - CARD_BANNER_W) / 2),
          width: w(CARD_BANNER_W),
          minWidth: 0,
        }}
        contentClassName="justify-center gap-[calc(var(--u)*6)]"
      >
        {leader && (
          <span className="flex shrink-0 text-gold drop-shadow-[0_1px_1px_rgba(0,0,0,.9)]" title="Party leader">
            <IconCrown style={{ width: u(CROWN), height: u(CROWN) }} stroke={2.4} aria-label="Party leader" />
          </span>
        )}
        <BannerName
          name={name}
          room={u(CARD_BANNER_UNITS - 2 * PAD - taken)}
          one={35}
          two={27}
          className="text-center"
        />
        <ShowcaseBadges
          ids={featuredBadges}
          className="mx-[calc(var(--u)*3)] gap-[calc(var(--u)*7)]!"
          sizeClass="h-[calc(var(--u)*44)] w-[calc(var(--u)*44)]"
        />
        {level != null && <LevelStar level={level} size={u(STAR)} />}
      </NameBanner>
    </div>
  );
}
