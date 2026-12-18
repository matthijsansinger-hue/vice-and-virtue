"use client";

import { AvatarCard, CARD_RATIO } from "./cosmetics/AvatarCard";
import { NameBanner, u } from "./cosmetics/NameBanner";
import { ShowcaseBadges } from "./ShowcaseBadges";
import { BANNER_H, BANNER_MIN, BANNER_PAD, BANNER_RAIL, CARD_BANNER_Y, CARD_H, CARD_W } from "@/lib/frames";
import { BannerName } from "./cosmetics/BannerName";
import type { CharacterConfig } from "@/lib/character";

// One player as their cosmetics show them: the avatar card (the boy or girl
// drawing in their rank ornament's frame) with their name banner over the bottom of it — the
// same colour + ornament — and their featured badges below that. Nothing about
// their role or camp. Static: no hover, no motion. Also the live preview in the
// banner customizer.
//
// The width comes from the CSS variable --card-w (set by the parent, so a grid
// can size every card at once); everything inside scales with it, and the whole
// card is CARD_HEIGHT widths tall, whoever it is: the frames, wings and halos
// included, all stay inside that box.
const BANNER_HEIGHT = BANNER_H / BANNER_MIN;
const BADGE = 0.15;
const BADGE_GAP = 0.02;
// How far the banner lies over the bottom of the card.
const OVERLAP = (CARD_H - CARD_BANNER_Y) / CARD_W + BANNER_RAIL / BANNER_MIN;
export const CARD_HEIGHT = CARD_RATIO + BANNER_HEIGHT - OVERLAP + BADGE_GAP + BADGE;

const w = (n: number) => `calc(var(--card-w) * ${n})`;

export function PlayerIdentityCard({
  name,
  character,
  bannerColor,
  ornament,
  featuredBadges,
}: {
  name: string;
  character: CharacterConfig | null;
  bannerColor: string | null | undefined;
  ornament: string | null | undefined;
  featuredBadges?: string[] | null;
}) {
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
        textClass="text-2xl"
      />
      <NameBanner
        color={bannerColor}
        ornament={ornament}
        unit={`calc(var(--card-w) / ${BANNER_MIN})`}
        crest={false}
        className="w-full shrink-0"
        style={{ marginTop: w(-OVERLAP) }}
        contentClassName="justify-center"
      >
        {/* The room for the name is the same in every banner. */}
        <BannerName name={name} room={u(BANNER_MIN - 2 * BANNER_PAD)} one={46} two={31} className="text-center" />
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
