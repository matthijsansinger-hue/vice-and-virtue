"use client";

import { AvatarCard, CARD_CREST_ROOM } from "./cosmetics/AvatarCard";
import { BannerShell } from "./cosmetics/BannerOrnament";
import { ShowcaseBadges } from "./ShowcaseBadges";
import { NAME_STYLE } from "@/lib/levelColors";
import type { CharacterConfig } from "@/lib/character";

// One player as their cosmetics show them: the avatar card (the boy or girl
// drawing in a frame wearing their banner colour + ornament) with their name
// banner across its foot — the same colour + ornament, the name and their
// featured badges. Nothing about their role or camp. Static: no hover, no
// motion. Also the live preview in the banner customizer.
//
// The card's width comes from the CSS variable --card-w (set by the parent, so
// a grid can size every card at once); everything inside scales with it. The
// whole card is CARD_HEIGHT widths tall: room for the card's crest on top
// (the same with or without an ornament, so nothing shifts), the 2:3 avatar
// card, and the banner hanging 0.14 widths below it.
const TOP_ROOM = Math.ceil(CARD_CREST_ROOM * 100) / 100; // 0.08
export const CARD_HEIGHT = TOP_ROOM + 1.5 - 0.1 + 0.24;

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
  const hasBadges = (featuredBadges ?? []).length > 0;

  return (
    <div
      className="relative flex flex-col items-center"
      style={{
        width: "var(--card-w)",
        height: `calc(var(--card-w) * ${CARD_HEIGHT})`,
        paddingTop: `calc(var(--card-w) * ${TOP_ROOM})`,
      }}
    >
      {/* A soft glow under the card lifts it off the night. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-[-12%] top-[12%] bottom-[-4%] -z-10 rounded-[40%]"
        style={{ background: "radial-gradient(closest-side, rgba(150,160,255,.16), rgba(150,160,255,0))" }}
      />
      <AvatarCard
        character={character}
        initials={name.slice(0, 2).toUpperCase()}
        color={bannerColor}
        ornament={ornament}
        className="aspect-[2/3] w-full shadow-[0_10px_28px_rgba(0,0,0,.55)]"
        textClass="text-2xl"
      />
      {/* The name banner, overlapping the foot of the avatar card. Its end
          caps stay inside the gap to the next card; no crest (it would sit on
          the drawing — the card has its own). */}
      <BannerShell
        color={bannerColor}
        ornament={ornament}
        cap="calc(var(--card-w) * 0.075)"
        reserve={false}
        crest={false}
        className="z-20 -mt-[calc(var(--card-w)*0.1)] flex w-[96%] items-center justify-center rounded-full shadow-[0_6px_16px_rgba(0,0,0,.55)]"
        style={{
          height: "calc(var(--card-w) * 0.24)",
          paddingInline: "calc(var(--card-w) * 0.08)",
          gap: "calc(var(--card-w) * 0.03)",
        }}
      >
        <span
          className="min-w-0 truncate font-semibold leading-none"
          style={{ fontSize: "clamp(9px, calc(var(--card-w) * 0.115), 19px)", ...NAME_STYLE }}
        >
          {name}
        </span>
        {hasBadges && (
          <ShowcaseBadges
            ids={featuredBadges}
            className="[&>*]:h-[calc(var(--card-w)*0.15)] [&>*]:w-[calc(var(--card-w)*0.15)]"
            sizeClass=""
          />
        )}
      </BannerShell>
    </div>
  );
}
