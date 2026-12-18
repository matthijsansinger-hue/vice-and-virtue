"use client";

// The avatar card: the player's full-body drawing in the artist's portrait
// frame for their rank ornament, with their banner colour in the frame's band —
// the same two picks as their name banner (2026-12-18). From back to front: the
// colour's fill, the drawing, the frame. The drawing is never recoloured or
// covered, and keeps the same place and size in every frame.
//
// The box is the whole frame, wings and halo included (CARD_ASPECT wide for its
// height): the caller gives one size (a height or a width) and nothing hangs
// outside it. Geometry and the pictures: lib/frames.ts.

import type { CSSProperties } from "react";
import { characterArt } from "../CharacterAvatar";
import type { CharacterConfig } from "@/lib/character";
import { CARD_ASPECT, CARD_FRAME, CARD_H, CARD_PICTURE, CARD_W, frameUrl } from "@/lib/frames";
import { BANNER_FILL, bannerFill } from "@/lib/levelColors";
import { isOrnament } from "@/lib/ornaments";

// No ornament: a plain gold-lined frame around the same drawing.
const PLAIN = { x: 13.6, top: 12.6, bottom: 6 }; // % of the card
const cq = (n: number) => `${(n / CARD_W) * 100}cqw`; // n art units

export function AvatarCard({
  character,
  initials,
  color,
  ornament,
  className = "",
  textClass = "text-2xl",
}: {
  character: CharacterConfig | null;
  initials: string;
  color: string | null | undefined;
  ornament: string | null | undefined;
  className?: string; // a height or a width, from the caller
  textClass?: string; // initials size when there's no character
}) {
  const tier = isOrnament(ornament) ? ornament : null;
  const fill = bannerFill(color);
  const cover: CSSProperties = {
    backgroundImage: frameUrl(`fill-${fill}-card`),
    backgroundSize: "100% 100%",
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
            inset: `${PLAIN.top}% ${PLAIN.x}% ${PLAIN.bottom}%`,
            borderRadius: cq(24),
            boxShadow: `0 0 0 ${cq(2)} rgba(34,20,6,.8), inset 0 0 0 ${cq(6)} #c99a2b, inset 0 0 0 ${cq(8.5)} rgba(34,20,6,.75)`,
          }}
        />
      )}

      {/* The drawing. Its clip is the window's outline, just under the frame;
          the wrapper is the whole card, so the outline is in card %. */}
      <span className="absolute inset-0 block" style={{ clipPath: art }}>
        <span
          className="absolute block overflow-hidden bg-black/40"
          style={{ ...CARD_PICTURE, borderRadius: tier ? undefined : cq(14) }}
        >
          {character ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={characterArt(character, "full")}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute inset-0 h-full w-full select-none object-cover"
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
            borderRadius: cq(14),
            boxShadow: `0 0 0 ${cq(4)} #c99a2b, 0 0 0 ${cq(6)} rgba(34,20,6,.75), inset 0 0 ${cq(16)} rgba(0,0,0,.4)`,
          }}
        />
      )}
    </span>
  );
}

// The card's height for a width of 1 (for layouts that size cards themselves).
export const CARD_RATIO = CARD_H / CARD_W;
