"use client";

// The avatar card: the player's full-body drawing in the artist's portrait
// frame for their rank ornament, with their banner colour as a band between the
// two — the same two picks as their name banner (2026-12-18). From back to
// front: the colour, the drawing, the frame. The drawing is never recoloured or
// covered, and keeps the same place and size in every frame.
//
// The box is the whole frame, wings and halo included (CARD_ASPECT wide for its
// height): the caller gives one size (a height or a width) and nothing hangs
// outside it. Geometry and the pictures: lib/frames.ts.

import type { CSSProperties } from "react";
import { characterArt, characterBackdrop } from "../CharacterAvatar";
import type { CharacterConfig } from "@/lib/character";
import { CARD_ASPECT, CARD_FRAME, CARD_H, CARD_PICTURE, CARD_W, FILL_SIZE, frameUrl } from "@/lib/frames";
import { BANNER_FILL, bannerFill } from "@/lib/levelColors";
import { isOrnament } from "@/lib/ornaments";
import { GOLD, INK } from "./NameBanner";

// No ornament: a plain gold frame, in the art's ink, around the same drawing.
const PLAIN = "12.8% 8.1% 7.2%"; // top, sides, bottom: % of the card
const cq = (n: number) => `${(n / CARD_W) * 100}cqw`; // n art units

export function AvatarCard({
  character,
  initials,
  color,
  ornament,
  className = "",
  textClass = "text-2xl",
  banner = false,
}: {
  character: CharacterConfig | null;
  initials: string;
  color: string | null | undefined;
  ornament: string | null | undefined;
  className?: string; // a height or a width, from the caller
  textClass?: string; // initials size when there's no character
  banner?: boolean; // a name banner lies over the bottom: the drawing stands above it
}) {
  const tier = isOrnament(ornament) ? ornament : null;
  const fill = bannerFill(color);
  const cover: CSSProperties = {
    backgroundImage: frameUrl(`fill-${fill}`),
    backgroundSize: cq(FILL_SIZE),
    backgroundColor: BANNER_FILL[fill],
  };
  const art = tier ? `polygon(${CARD_FRAME[tier].picture})` : undefined;
  return (
    <span
      className={`relative isolate block shrink-0 [container-type:inline-size] ${className}`}
      style={{ aspectRatio: CARD_ASPECT }}
    >
      {tier ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 block"
          style={{ ...cover, clipPath: `polygon(${CARD_FRAME[tier].fill})` }}
        />
      ) : (
        <span
          aria-hidden
          className="pointer-events-none absolute block"
          style={{
            ...cover,
            inset: PLAIN,
            borderRadius: `${cq(34)} ${cq(29)} ${cq(36)} ${cq(31)}`,
            boxShadow: `inset 0 0 0 ${cq(3)} ${INK}, inset 0 0 0 ${cq(11)} ${GOLD}, inset 0 0 0 ${cq(13.5)} ${INK}`,
          }}
        />
      )}

      {/* The drawing. Its clip is the window's outline, just under the frame;
          the wrapper is the whole card, so the outline is in card %. */}
      <span className="absolute inset-0 block" style={{ clipPath: art }}>
        <span
          className="absolute block overflow-hidden bg-black/40"
          style={{
            ...CARD_PICTURE,
            borderRadius: tier ? undefined : cq(18),
            // The drawing's own flat background, for where it has moved away.
            backgroundColor: character ? characterBackdrop(character) : undefined,
          }}
        >
          {character ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={characterArt(character, "full")}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute inset-0 h-full w-full select-none object-cover"
              style={banner ? { transform: "translateY(-9.4%) scale(.91)" } : undefined}
            />
          ) : (
            <span className={`flex h-full w-full items-center justify-center font-semibold text-cream ${textClass}`}>
              {initials}
            </span>
          )}
        </span>
      </span>

      {tier ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 block"
          style={{ backgroundImage: frameUrl(`card-${tier}`), backgroundSize: "100% 100%" }}
        />
      ) : (
        <span
          aria-hidden
          className="pointer-events-none absolute block"
          style={{
            ...CARD_PICTURE,
            borderRadius: cq(18),
            boxShadow: `0 0 0 ${cq(2)} ${INK}`,
          }}
        />
      )}
    </span>
  );
}

// The card's height for a width of 1 (for layouts that size cards themselves).
export const CARD_RATIO = CARD_H / CARD_W;
