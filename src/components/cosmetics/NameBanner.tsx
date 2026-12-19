"use client";

// The name banner: the artist's hand-drawn frame for the player's rank ornament
// around their banner colour, with your content (name, badges, level) in its
// window (2026-12-18). From back to front:
//   1 the colour, cut to the window's outline
//   2 the rails, which repeat (never stretch), and the two ends over them
//   3 the crest (halo, crown, tuft) and the bottom gem, in the middle
//   4 the content
// Sizes come from --u, the size of one art unit: set it with `unit`. The box is
// the whole frame, wings and all (BANNER_H units high), so nothing ever hangs
// outside it. It is the same with no ornament: then a plain gold bar.
// Geometry and the pictures: lib/frames.ts.

import type { CSSProperties, ReactNode } from "react";
import {
  BANNER_CLIP,
  BANNER_FRAME,
  BANNER_H,
  BANNER_MID,
  BANNER_MIN,
  FILL_SIZE,
  RAIL_UNDER,
  RAIL_W,
  bannerPad,
  frameUrl,
  type BannerFrame,
  type Piece,
} from "@/lib/frames";
import { BANNER_FILL, bannerFill } from "@/lib/levelColors";
import { isOrnament } from "@/lib/ornaments";

// n art units as a CSS length.
export const u = (n: number) => `calc(var(--u) * ${n})`;

// The window is 80 units high; content gets this much of it.
const CONTENT_H = 74;

// The art's ink, and the plain frame's gold.
export const INK = "#2b211a";
export const GOLD = "#d3a04c";

export function NameBanner({
  color,
  ornament,
  unit,
  crest = true,
  inset = 14,
  className = "",
  style,
  contentClassName = "",
  children,
}: {
  color: string | null | undefined;
  ornament: string | null | undefined;
  unit?: string; // the size of one art unit, e.g. "0.46px" (default: inherits --u)
  crest?: boolean; // false: no crest on the top rail (on an avatar card, under the drawing's feet)
  inset?: number; // extra space beside the content, in art units, on top of the frame's own (bannerPad)
  className?: string; // width and placing (the height follows from the unit)
  style?: CSSProperties;
  contentClassName?: string; // extra layout for the content row
  children?: ReactNode;
}) {
  const tier = isOrnament(ornament) ? ornament : null;
  const f = tier ? BANNER_FRAME[tier] : null;
  const pad = bannerPad(tier) + inset;
  return (
    <span
      className={`relative isolate block ${className}`}
      style={{ ...(unit ? { ["--u" as string]: unit } : null), height: u(BANNER_H), minWidth: u(BANNER_MIN), ...style }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 block"
      >
        <Fill color={color} clip={tier ? BANNER_CLIP[tier] : PLAIN_CLIP} />
        {tier && f ? (
          <>
            <Rail tier={tier} end={f.end} />
            <Rail tier={tier} end={f.end} right />
            <End tier={tier} f={f} />
            <End tier={tier} f={f} right />
            {crest && f.crest && <Gem tier={tier} f={f} piece={f.crest} />}
            {f.gem && <Gem tier={tier} f={f} piece={f.gem} />}
          </>
        ) : (
          <PlainFrame />
        )}
      </span>
      <span
        className={`absolute flex min-w-0 items-center ${contentClassName}`}
        style={{ left: u(pad), right: u(pad), top: u(BANNER_MID - CONTENT_H / 2), height: u(CONTENT_H) }}
      >
        {children}
      </span>
    </span>
  );
}

// The colour: a seamless square of paper grain, cut to the window's outline.
function Fill({ color, clip }: { color: string | null | undefined; clip: string }) {
  const id = bannerFill(color);
  return (
    <span
      className="absolute inset-0 block"
      style={{
        clipPath: clip,
        backgroundColor: BANNER_FILL[id],
        backgroundImage: frameUrl(`fill-${id}`),
        backgroundSize: `${u(FILL_SIZE)} ${u(FILL_SIZE)}`,
      }}
    />
  );
}

// The rails of one half, from under its end to the middle. The right half is the
// same thing mirrored, so the two meet whatever the banner's width.
function Rail({ tier, end, right = false }: { tier: string; end: number; right?: boolean }) {
  return (
    <span
      className="absolute inset-y-0 left-0 block overflow-hidden"
      style={{
        width: "calc(50% + 0.5px)",
        ...(right ? { left: "auto", right: 0, transform: "scaleX(-1)" } : null),
      }}
    >
      <span
        className="absolute inset-y-0 right-0 block"
        style={{
          left: u(end - RAIL_UNDER),
          backgroundImage: frameUrl(`rail-${tier}`),
          backgroundRepeat: "repeat-x",
          backgroundSize: `${u(RAIL_W)} ${u(BANNER_H)}`,
        }}
      />
    </span>
  );
}

function End({ tier, f, right = false }: { tier: string; f: BannerFrame; right?: boolean }) {
  return (
    <span
      className="absolute inset-y-0 block"
      style={{
        [right ? "right" : "left"]: 0,
        width: u(f.end),
        backgroundImage: frameUrl(`banner-${tier}`),
        backgroundRepeat: "no-repeat",
        backgroundSize: `${u(f.sheet)} ${u(BANNER_H)}`,
        backgroundPosition: `${u(right ? -f.rightX : 0)} 0`,
      }}
    />
  );
}

// The crest or the bottom gem: a cell of the sheet, on the rail, in the middle.
function Gem({ tier, f, piece }: { tier: string; f: BannerFrame; piece: Piece }) {
  const { rect, at, y, k } = piece;
  const [x0, y0, w, h] = rect;
  return (
    <span
      className="absolute block"
      style={{
        left: `calc(50% - var(--u) * ${at[0] * k})`,
        top: u(y - at[1] * k),
        width: u(w * k),
        height: u(h * k),
        backgroundImage: frameUrl(`banner-${tier}`),
        backgroundRepeat: "no-repeat",
        backgroundSize: `${u(f.sheet * k)} ${u(BANNER_H * k)}`,
        backgroundPosition: `${u(-x0 * k)} ${u(-y0 * k)}`,
      }}
    />
  );
}

// No ornament: a plain gold bar in the same ink, its window where every frame
// has it. The corners are a little uneven, like the rest of the art.
const PLAIN = { x: 5, top: 53, h: 109 };
const PLAIN_RADIUS = `${u(36)} ${u(30)} ${u(38)} ${u(32)} / ${u(32)} ${u(38)} ${u(30)} ${u(36)}`;
const PLAIN_CLIP = `inset(${u(PLAIN.top + 3)} ${u(PLAIN.x + 3)} ${u(BANNER_H - PLAIN.top - PLAIN.h + 3)} round ${u(29)})`;
function PlainFrame() {
  return (
    <span
      className="absolute block"
      style={{
        left: u(PLAIN.x),
        right: u(PLAIN.x),
        top: u(PLAIN.top),
        height: u(PLAIN.h),
        borderRadius: PLAIN_RADIUS,
        boxShadow: `inset 0 0 0 ${u(3)} ${INK}, inset 0 0 0 ${u(11.5)} ${GOLD}, inset 0 0 0 ${u(14)} ${INK}`,
      }}
    />
  );
}
