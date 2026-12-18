"use client";

// The avatar card: the player's full-body drawing in a frame that wears their
// banner colour and ornament — the same two picks as their name banner
// (2026-12-18). The drawing itself is never recoloured or covered: it sits in
// a window inside a frame band (6% of the card's width all round); the
// ornament lives on the band, its edges and outside it.
//   1 BaseColorLayer + 2 SurfaceTexture + 3 DecorativePattern + 4 Highlight
//     on the frame band (the art window covers the middle)
//   — ContentLayer: the drawing
//   5 BorderOverlay (outer edge + the window's trim) 6 CornerOrnament ×4
//   7 ExteriorOrnament: the crest on the top edge
// Sizes are in cqw (the card is an inline-size container), so the ornaments
// follow the card from a 60 px reveal card to the 300 px profile card. The card
// keeps the caller's box: set a 2:3 size (e.g. `aspect-[2/3] h-72`). The
// corners stand 6.25% and the crest 7.8% of the width outside it.

import { characterArt } from "../CharacterAvatar";
import type { CharacterConfig } from "@/lib/character";
import { bannerBase } from "@/lib/levelColors";
import { ORNAMENT_THEME, isOrnament } from "@/lib/ornaments";
import { CardCorner, CardCrest } from "./ornamentArt";

// How far the crest stands above the card, as a share of its width.
export const CARD_CREST_ROOM = 0.078;

// The corner drawing is 160 units for 20% of the card's width, with the card's
// edge at unit 50 — so it starts 6.25% outside the card.
const CORNER_SIZE = "20cqw";
const CORNER_OUT = "-6.25cqw";
const CORNERS = [
  { key: "tl", pos: { left: CORNER_OUT, top: CORNER_OUT }, flip: "" },
  { key: "tr", pos: { right: CORNER_OUT, top: CORNER_OUT }, flip: "scaleX(-1)" },
  { key: "bl", pos: { left: CORNER_OUT, bottom: CORNER_OUT }, flip: "scaleY(-1)" },
  { key: "br", pos: { right: CORNER_OUT, bottom: CORNER_OUT }, flip: "scale(-1,-1)" },
];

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
  className?: string; // the 2:3 box + shadow, from the caller
  textClass?: string; // initials size when there's no character
}) {
  const tier = isOrnament(ornament) ? ornament : null;
  const t = tier ? ORNAMENT_THEME[tier] : null;
  return (
    <span className={`relative isolate block shrink-0 [container-type:inline-size] ${className}`}>
      {/* The frame: colour, texture, pattern, highlight. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ borderRadius: "8cqw", background: bannerBase(color), isolation: "isolate" }}
      >
        {t && (
          <>
            <span
              className="absolute inset-0"
              style={{
                backgroundImage: t.texture.image,
                backgroundSize: t.texture.size,
                opacity: t.texture.opacity,
                mixBlendMode: t.texture.blend,
              }}
            />
            <span
              className="absolute inset-0"
              style={{ background: t.pattern.image, opacity: t.pattern.opacity, mixBlendMode: t.pattern.blend }}
            />
            <span className="absolute inset-0" style={{ background: t.highlight }} />
          </>
        )}
      </span>

      {/* The drawing, untouched, in its window. */}
      <span className="absolute overflow-hidden bg-black/30" style={{ inset: "6cqw", borderRadius: "2.5cqw" }}>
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

      {/* The window's trim and the outer border. */}
      <span
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          inset: "6cqw",
          borderRadius: "2.5cqw",
          boxShadow: t
            ? `0 0 0 1.5px ${t.metal}, 0 0 0 2.5px ${t.metalLo}, inset 0 0 10px rgba(0,0,0,.25)`
            : "0 0 0 1px rgba(227,181,16,.75), inset 0 0 10px rgba(0,0,0,.2)",
        }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          borderRadius: "8cqw",
          boxShadow: t
            ? [t.border, t.glow].filter(Boolean).join(", ")
            : "inset 0 0 0 2px #e3b510, inset 0 0 0 3px rgba(0,0,0,.25)",
        }}
      />

      {tier && (
        <>
          {CORNERS.map((c) => (
            <span
              key={c.key}
              aria-hidden
              className="pointer-events-none absolute z-10"
              style={{ ...c.pos, width: CORNER_SIZE, height: CORNER_SIZE, transform: c.flip || undefined }}
            >
              <CardCorner tier={tier} />
            </span>
          ))}
          <span
            aria-hidden
            className="pointer-events-none absolute z-10"
            style={{ left: "32cqw", width: "36cqw", top: `-${CARD_CREST_ROOM * 100}cqw`, height: "10.8cqw" }}
          >
            <CardCrest tier={tier} />
          </span>
        </>
      )}
    </span>
  );
}
