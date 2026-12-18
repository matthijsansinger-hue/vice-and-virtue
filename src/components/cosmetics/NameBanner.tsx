"use client";

// The name banner (2026-12-18): the artist's frame for the player's rank
// ornament around the painted fill of their banner colour, with your content
// (name, badges, level) in its window. From back to front:
//   1 the colour's fill, cut to the window's outline
//   2 the frame (its window only holds the soft shade it casts), stretched
//     along the plain rail; the ends keep their shape
//   3 the crest (halo, crown, gem) and the bottom gem, in the middle
//   4 the content
// Sizes come from --u, the size of one art unit: set it with `unit`. The box is
// the whole frame, wings and all (BANNER_H units high), so nothing ever hangs
// outside it. It is the same with no ornament: then a plain gold-lined bar.
// Geometry and the pictures: lib/frames.ts.

import type { CSSProperties, ReactNode } from "react";
import {
  BANNER_ART_H,
  BANNER_CLIP,
  BANNER_FRAME,
  BANNER_H,
  BANNER_MID,
  BANNER_MIN,
  BANNER_PAD,
  BANNER_TOP,
  GEM_SCALE,
  frameUrl,
  type BannerFrame,
} from "@/lib/frames";
import { BANNER_FILL, bannerFill } from "@/lib/levelColors";
import { isOrnament } from "@/lib/ornaments";

// n art units as a CSS length.
export const u = (n: number) => `calc(var(--u) * ${n})`;

// The window is 69 units high; content gets this much of it.
const CONTENT_H = 64;

export function NameBanner({
  color,
  ornament,
  unit,
  crest = true,
  className = "",
  style,
  contentClassName = "",
  children,
}: {
  color: string | null | undefined;
  ornament: string | null | undefined;
  unit?: string; // the size of one art unit, e.g. "0.46px" (default: inherits --u)
  crest?: boolean; // false: no crest on the top rail (something else sits there)
  className?: string; // width and placing (the height follows from the unit)
  style?: CSSProperties;
  contentClassName?: string; // extra layout for the content row
  children?: ReactNode;
}) {
  const tier = isOrnament(ornament) ? ornament : null;
  const f = tier ? BANNER_FRAME[tier] : null;
  return (
    <span
      className={`relative isolate block ${className}`}
      style={{ ...(unit ? { ["--u" as string]: unit } : null), height: u(BANNER_H), minWidth: u(BANNER_MIN), ...style }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -z-10 block"
        style={{ top: u(BANNER_TOP), height: u(BANNER_ART_H) }}
      >
        <Fill color={color} clip={tier ? BANNER_CLIP[tier] : PLAIN_CLIP} />
        {tier && f ? (
          <>
            <span
              className="absolute inset-x-0 top-0 block"
              style={{
                height: u(BANNER_ART_H),
                borderStyle: "solid",
                borderWidth: 0,
                // The rail is the sheet's middle slice; the rows under the
                // frame (crest and gem) are the bottom slice, drawn 0 high.
                borderImageSource: frameUrl(`banner-${tier}`),
                borderImageSlice: `0 ${f.ends[1] * 2} ${(f.sheet[1] - BANNER_ART_H) * 2} ${f.ends[0] * 2} fill`,
                borderImageWidth: `0 ${u(f.ends[1])} 0 ${u(f.ends[0])}`,
                borderImageRepeat: "stretch",
              }}
            />
            {crest && <Gem tier={tier} f={f} piece="crest" />}
            <Gem tier={tier} f={f} piece="gem" />
          </>
        ) : (
          <PlainFrame />
        )}
      </span>
      <span
        className={`absolute flex min-w-0 items-center ${contentClassName}`}
        style={{ left: u(BANNER_PAD), right: u(BANNER_PAD), top: u(BANNER_MID - CONTENT_H / 2), height: u(CONTENT_H) }}
      >
        {children}
      </span>
    </span>
  );
}

// The painted fill: one half and its mirror image, at the art's own scale, with
// its marks (claws, cracks) at the two ends.
function Fill({ color, clip }: { color: string | null | undefined; clip: string }) {
  const id = bannerFill(color);
  const half: CSSProperties = {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: "calc(50% + 0.5px)",
    backgroundImage: frameUrl(`fill-${id}`),
    backgroundRepeat: "no-repeat",
    backgroundPosition: `${u(44)} ${u(82)}`,
    backgroundSize: `${u(540)} ${u(80)}`,
  };
  return (
    <span className="absolute inset-0 block" style={{ clipPath: clip, backgroundColor: BANNER_FILL[id] }}>
      <span style={{ ...half, left: 0 }} />
      <span style={{ ...half, right: 0, transform: "scaleX(-1)" }} />
    </span>
  );
}

// The crest or the bottom gem: a cell of the sheet, on the rail, in the middle.
function Gem({ tier, f, piece }: { tier: string; f: BannerFrame; piece: "crest" | "gem" }) {
  const { rect, at, y } = f[piece];
  const [x0, y0, w, h] = rect;
  const k = GEM_SCALE;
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
        backgroundSize: `${u(f.sheet[0] * k)} ${u(f.sheet[1] * k)}`,
        backgroundPosition: `${u(-x0 * k)} ${u(-y0 * k)}`,
      }}
    />
  );
}

// No ornament: a bar with a gold line, its window where every frame has it.
const PLAIN = { x: 62, top: 82, h: 79 };
const PLAIN_CLIP = `inset(${u(PLAIN.top)} ${u(PLAIN.x)} ${u(BANNER_ART_H - PLAIN.top - PLAIN.h)} round ${u(PLAIN.h / 2)})`;
function PlainFrame() {
  return (
    <span
      className="absolute block"
      style={{
        left: u(PLAIN.x),
        right: u(PLAIN.x),
        top: u(PLAIN.top),
        height: u(PLAIN.h),
        borderRadius: u(PLAIN.h / 2),
        boxShadow: `inset 0 0 0 ${u(4)} #c99a2b, inset 0 0 0 ${u(6)} rgba(34,20,6,.75), inset 0 ${u(8)} ${u(16)} rgba(0,0,0,.4), 0 0 0 ${u(1.5)} rgba(34,20,6,.8)`,
      }}
    />
  );
}
