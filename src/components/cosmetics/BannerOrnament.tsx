"use client";

// The name banner's look, as layers (2026-12-18). Drop <BannerOrnament> into
// any element that is `relative isolate` with a border radius — the banner bar,
// a lobby row, a leaderboard row — and it paints, in order:
//   1 BaseColorLayer        the banner colour (lib/levelColors.ts)
//   2 SurfaceTextureOverlay the ornament tier's texture, blended
//   3 DecorativePattern     the tier's pattern (claw marks, rays, moss…)
//   4 HighlightOverlay      a sheen
//   — ContentLayer          the element's own children (name, badges, level)
//   5 BorderOverlay         the tier's border (+ Divine's glow)
//   6 ExteriorOrnament      the end caps (both ends) and, for Noble / Divine,
//                           a small crest on the top edge
// 1–4 sit behind the content (z -1, inside the element's stacking context),
// 5–6 in front of it but only on the edge and outside it, so they never cover
// the name, badges or level. The end caps stand outside the banner: a banner
// keeps that room free on both sides (capRoom), the same with or without an
// ornament, so equipping one never moves anything.

import type { CSSProperties, ReactNode } from "react";
import { bannerBase } from "@/lib/levelColors";
import { DEFAULT_BORDER, ORNAMENT_THEME, isOrnament } from "@/lib/ornaments";
import { BannerCap, BannerCrest, hasBannerCrest } from "./ornamentArt";

// The end cap's width, by banner size (or any CSS length).
export type CapSize = "sm" | "md" | "lg" | (string & {});
const CAP_W: Record<string, string> = { sm: "14px", md: "17px", lg: "30px" };

export function capWidth(cap: CapSize): string {
  return CAP_W[cap] ?? cap;
}

// How far a cap stands outside the banner (its drawing reaches 85% of its
// width past the edge, Divine's glow a little more): the room to keep free on
// each side.
export function capRoom(cap: CapSize): string {
  return `calc(${capWidth(cap)} * 0.9)`;
}

export function BannerOrnament({
  color,
  ornament,
  cap = "sm",
  border,
  crest = true,
}: {
  color: string | null | undefined;
  ornament: string | null | undefined;
  cap?: CapSize;
  border?: string; // the border without an ornament (default: a thin gold line)
  crest?: boolean; // false: no top crest (e.g. a banner laid over the avatar card)
}) {
  const tier = isOrnament(ornament) ? ornament : null;
  const t = tier ? ORNAMENT_THEME[tier] : null;
  const w = capWidth(cap);
  const layer: CSSProperties = { position: "absolute", inset: 0 };
  return (
    <>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        style={{ borderRadius: "inherit", isolation: "isolate" }}
      >
        <span style={{ ...layer, background: bannerBase(color) }} />
        {t && (
          <>
            <span
              style={{
                ...layer,
                backgroundImage: t.texture.image,
                backgroundSize: t.texture.size,
                opacity: t.texture.opacity,
                mixBlendMode: t.texture.blend,
              }}
            />
            <span style={{ ...layer, background: t.pattern.image, opacity: t.pattern.opacity, mixBlendMode: t.pattern.blend }} />
            <span style={{ ...layer, background: t.highlight }} />
          </>
        )}
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          borderRadius: "inherit",
          boxShadow: t ? [t.border, t.glow].filter(Boolean).join(", ") : border ?? DEFAULT_BORDER,
        }}
      />
      {tier && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 z-10"
            style={{ left: "100%", width: w, transform: `translateX(calc(${w} * -0.15))` }}
          >
            <BannerCap tier={tier} />
          </span>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 z-10"
            style={{ right: "100%", width: w, transform: `translateX(calc(${w} * 0.15)) scaleX(-1)` }}
          >
            <BannerCap tier={tier} />
          </span>
          {crest && hasBannerCrest(tier) && (
            <span
              aria-hidden
              className="pointer-events-none absolute left-1/2 z-10"
              style={{
                // 1.4 caps wide; its top edge line (y 19 of 24) on the
                // banner's edge, so it stands 0.44 caps above it — less
                // than the 8 px between stacked rows.
                width: `calc(${w} * 1.4)`,
                height: `calc(${w} * 0.56)`,
                top: `calc(${w} * -0.443)`,
                transform: "translateX(-50%)",
              }}
            >
              <BannerCrest tier={tier} />
            </span>
          )}
        </>
      )}
    </>
  );
}

// A plain banner surface: a span with the layers and your content on top.
// `reserve` keeps the end caps' room free on both sides (default on); pass
// `className` for the layout (flex, radius, padding) and the width.
export function BannerShell({
  color,
  ornament,
  cap = "sm",
  reserve = true,
  crest = true,
  border,
  className = "",
  style,
  children,
}: {
  color: string | null | undefined;
  ornament: string | null | undefined;
  cap?: CapSize;
  reserve?: boolean;
  crest?: boolean;
  border?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <span
      className={`relative isolate ${className}`}
      style={{ ...(reserve ? { marginInline: capRoom(cap) } : null), ...style }}
    >
      <BannerOrnament color={color} ornament={ornament} cap={cap} border={border} crest={crest} />
      {children}
    </span>
  );
}
