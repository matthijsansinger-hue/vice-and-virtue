"use client";

import { CharacterAvatar } from "./CharacterAvatar";
import { ShowcaseBadges } from "./ShowcaseBadges";
import { bannerBg, nameColorStyle, bannerTextLight } from "@/lib/levelColors";
import type { CharacterConfig } from "@/lib/character";

// One player as their cosmetics show them: the full-body avatar card (the boy or
// girl drawing in its gold frame) with their name banner across its foot — the
// banner colour, the name in their name colour and their featured badges.
// Nothing about their role or camp. Static: no hover, no motion.
//
// The card's width comes from the CSS variable --card-w (set by the parent, so
// a grid can size every card at once); everything inside scales with it. The
// avatar keeps the drawings' 2:3, and the whole card is CARD_HEIGHT widths tall.
export const CARD_HEIGHT = 1.64;

export function PlayerIdentityCard({
  name,
  character,
  nameColor,
  bannerColor,
  featuredBadges,
}: {
  name: string;
  character: CharacterConfig | null;
  nameColor: string | null;
  bannerColor: string | null;
  featuredBadges?: string[] | null;
}) {
  const customBg = bannerBg(bannerColor);
  const lightText = customBg ? bannerTextLight(bannerColor) : false;
  const nameStyle =
    nameColorStyle(nameColor) ??
    (lightText ? { textShadow: "0 1px 3px rgba(0,0,0,.65)" } : undefined);
  const hasBadges = (featuredBadges ?? []).length > 0;

  return (
    <div
      className="relative flex flex-col items-center"
      style={{ width: "var(--card-w)", height: `calc(var(--card-w) * ${CARD_HEIGHT})` }}
    >
      {/* A soft glow under the card lifts it off the night. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-[-12%] top-[8%] bottom-[-4%] -z-10 rounded-[40%]"
        style={{ background: "radial-gradient(closest-side, rgba(150,160,255,.16), rgba(150,160,255,0))" }}
      />
      <CharacterAvatar
        character={character}
        initials={name.slice(0, 2).toUpperCase()}
        variant="full"
        className="aspect-[2/3] w-full shadow-[0_10px_28px_rgba(0,0,0,.55)]"
        textClass="text-2xl"
      />
      {/* The name banner, overlapping the foot of the avatar card. */}
      <div
        className="relative -mt-[calc(var(--card-w)*0.1)] flex w-[104%] items-center justify-center rounded-full border border-gold/50 shadow-[0_6px_16px_rgba(0,0,0,.55)]"
        style={{
          background: customBg ?? "var(--color-cream)",
          height: "calc(var(--card-w) * 0.24)",
          paddingInline: "calc(var(--card-w) * 0.07)",
          gap: "calc(var(--card-w) * 0.03)",
        }}
      >
        <span
          className={`min-w-0 truncate font-semibold leading-none ${lightText ? "text-cream" : "text-home-bg"}`}
          style={{ fontSize: "clamp(9px, calc(var(--card-w) * 0.115), 19px)", ...nameStyle }}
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
      </div>
    </div>
  );
}
