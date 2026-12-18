"use client";

// The ornament drawings, one set per rank tier (lib/ornaments.ts has the
// palette). Four pieces, each drawn for its own place — the card's are drawn
// for its 2:3 frame, not the banner's stretched:
//   BannerCap   — the banner's end (right end; the left is mirrored). viewBox
//                 40×120: the banner spans y 0–120 and its edge is at x = 6, so
//                 nearly all of it stands OUTSIDE the banner.
//   BannerCrest — a small crest on the banner's top edge (Noble, Divine only).
//                 viewBox 60×24, the banner's top edge at y = 19.
//   CardCorner  — the card's top-left corner (the others are mirrored).
//                 viewBox 160×160: the card's edges at x = 50 / y = 50, its
//                 frame band ends at 98 (1 unit = 0.125% of the card's width).
//   CardCrest   — the crest on the card's top edge. viewBox 120×36, the card's
//                 top edge at y = 26.
// Everything is static, and nothing reaches past the frame band onto the art
// or onto the banner's name, badges or level.
//
// The artist can replace any piece with a picture later: each is one
// component, sized and placed by the layer components.

import { useId } from "react";
import { ORNAMENT_THEME, type OrnamentTier } from "@/lib/ornaments";

// A leaf pointing along +x, 22 long.
const LEAF = "M0 0 C5 -7 15 -7 22 0 C15 7 5 7 0 0 Z";

// A feather pointing along +x, `l` long.
function feather(l: number, w: number): string {
  return `M0 0 C${l * 0.35} ${-w} ${l * 0.8} ${-w * 0.7} ${l} 0 C${l * 0.8} ${w * 0.45} ${l * 0.35} ${w * 0.55} 0 0 Z`;
}

// A star with `n` points.
function star(cx: number, cy: number, r1: number, r2: number, n: number, rot = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? r1 : r2;
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join(" L")} Z`;
}

// Gradients shared by a drawing: metal, material, gem.
function Defs({ id, tier }: { id: string; tier: OrnamentTier }) {
  const t = ORNAMENT_THEME[tier];
  return (
    <defs>
      <linearGradient id={`${id}m`} x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor={t.metalHi} />
        <stop offset="0.45" stopColor={t.metal} />
        <stop offset="1" stopColor={t.metalLo} />
      </linearGradient>
      <linearGradient id={`${id}a`} x1="0" y1="0" x2="0.5" y2="1">
        <stop offset="0" stopColor={t.accentHi} />
        <stop offset="0.55" stopColor={t.accent} />
        <stop offset="1" stopColor={t.accentLo} />
      </linearGradient>
      <radialGradient id={`${id}g`} cx="0.35" cy="0.3" r="0.75">
        <stop offset="0" stopColor={t.gemHi} />
        <stop offset="0.5" stopColor={t.gem} />
        <stop offset="1" stopColor={t.metalLo} />
      </radialGradient>
    </defs>
  );
}

function useIds() {
  const id = "o" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return { id, m: `url(#${id}m)`, a: `url(#${id}a)`, g: `url(#${id}g)` };
}

const SVG_BASE = {
  xmlns: "http://www.w3.org/2000/svg",
  overflow: "visible",
  "aria-hidden": true,
  focusable: "false",
} as const;

// ---- The banner's end -----------------------------------------------------

export function BannerCap({ tier }: { tier: OrnamentTier }) {
  const t = ORNAMENT_THEME[tier];
  const { id, m, a, g } = useIds();
  return (
    <svg {...SVG_BASE} viewBox="0 0 40 120" preserveAspectRatio="xMinYMid meet" className="block h-full w-full">
      <Defs id={id} tier={tier} />
      {tier === "earthen" && (
        <g strokeLinejoin="round">
          <polygon points="2,30 15,22 27,31 25,47 8,50" fill={a} stroke={t.accentLo} strokeWidth="1.4" />
          <path d="M13 27 L16 36 L12 44" fill="none" stroke={t.accentLo} strokeWidth="1" />
          <polygon points="2,72 17,68 29,79 21,97 6,92" fill={a} stroke={t.accentLo} strokeWidth="1.4" />
          <path d="M18 72 L21 82 L15 90" fill="none" stroke={t.accentLo} strokeWidth="1" />
          <rect x="-2" y="48" width="18" height="24" rx="4" fill={m} stroke={t.metalLo} strokeWidth="1.4" />
          <circle cx="7" cy="55" r="1.9" fill={t.metalHi} stroke={t.metalLo} strokeWidth=".6" />
          <circle cx="7" cy="65" r="1.9" fill={t.metalHi} stroke={t.metalLo} strokeWidth=".6" />
        </g>
      )}
      {tier === "verdant" && (
        <g strokeLinejoin="round">
          <path d="M5 60 C14 56 17 46 21 34" fill="none" stroke={t.accentLo} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M5 60 C14 64 17 74 21 86" fill="none" stroke={t.accentLo} strokeWidth="2.4" strokeLinecap="round" />
          {[
            "translate(19 38) rotate(-62)",
            "translate(17 60) rotate(0) scale(.95)",
            "translate(19 82) rotate(62)",
            "translate(11 48) rotate(-112) scale(.55)",
            "translate(11 72) rotate(112) scale(.55)",
          ].map((tf) => (
            <g key={tf} transform={tf}>
              <path d={LEAF} fill={a} stroke={t.accentLo} strokeWidth="1.1" />
              <path d="M2 0 L19 0" stroke={t.accentLo} strokeWidth=".7" opacity=".8" />
            </g>
          ))}
          <circle cx="6" cy="60" r="6.5" fill={g} stroke={t.metalLo} strokeWidth="1.6" />
          <circle cx="4.3" cy="57.8" r="1.7" fill="#fff" opacity=".75" />
        </g>
      )}
      {tier === "primal" && (
        <g strokeLinejoin="round">
          <path d="M3 46 C16 42 26 32 31 9 C33 26 25 41 6 53 Z" fill={a} stroke={t.accentLo} strokeWidth="1.2" />
          <path d="M14 43 l4 -5 M21 37 l3.5 -5 M26 28 l2.5 -5" stroke={t.accentLo} strokeWidth="1" />
          <path d="M3 74 C15 78 23 90 25 111 C17 98 11 89 5 85 Z" fill={a} stroke={t.accentLo} strokeWidth="1.2" />
          <path d="M13 56 q7 3 4 7 q6 2 3 6 q4 3 -2 6" fill="none" stroke="#4a2a14" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="-1" y="49" width="15" height="22" rx="3" fill={m} stroke={t.metalLo} strokeWidth="1.3" />
          <path d="M1 55 l3.5 3 3.5 -3 3.5 3 M1 63 l3.5 3 3.5 -3 3.5 3" fill="none" stroke={t.metalLo} strokeWidth="1.1" />
        </g>
      )}
      {tier === "noble" && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {["", "matrix(1 0 0 -1 0 120)"].map((tf) => (
            <g key={tf || "top"} transform={tf || undefined}>
              <path d="M4 45 C16 45 27 35 23 25 C20 18 11 20 13 27 C14 31 18 31 18 28" fill="none" stroke={t.metalLo} strokeWidth="4.4" />
              <path d="M4 45 C16 45 27 35 23 25 C20 18 11 20 13 27 C14 31 18 31 18 28" fill="none" stroke={m} strokeWidth="2.8" />
              <path d="M13 60 C17 51 25 49 28 44 C27 52 23 56 21 60" fill={m} stroke={t.metalLo} strokeWidth="1" />
              <circle cx="26" cy="22" r="2.1" fill={t.accentHi} stroke={t.accentLo} strokeWidth=".6" />
            </g>
          ))}
          <path d="M6 60 C14 52 27 54 37 60 C27 66 14 68 6 60 Z" fill={m} stroke={t.metalLo} strokeWidth="1.1" />
          <circle cx="8" cy="60" r="7.5" fill={m} stroke={t.metalLo} strokeWidth="1.1" />
          <circle cx="8" cy="60" r="5" fill={g} />
          <circle cx="6.5" cy="58.2" r="1.4" fill="#fff" opacity=".8" />
        </g>
      )}
      {tier === "divine" && (
        <g strokeLinejoin="round" style={{ filter: "drop-shadow(0 0 2px rgba(255,226,140,.85))" }}>
          {[
            [-74, 50],
            [-52, 45],
            [-30, 39],
            [-8, 31],
            [16, 23],
            [40, 16],
          ].map(([ang, len]) => (
            <g key={ang} transform={`translate(6 60) rotate(${ang})`}>
              <path d={feather(len, 5.5)} fill={a} stroke={t.metal} strokeWidth="1.1" />
              <path d={`M2 0 L${len * 0.88} 0`} stroke={t.metal} strokeWidth=".6" opacity=".7" />
            </g>
          ))}
          <path d={star(33, 13, 5, 1.6, 4, -90)} fill={t.metalHi} stroke={t.metal} strokeWidth=".6" />
          <circle cx="6" cy="60" r="6.5" fill={g} stroke={t.metal} strokeWidth="1.6" />
          <circle cx="4.3" cy="57.8" r="1.8" fill="#fff" />
        </g>
      )}
    </svg>
  );
}

// ---- The banner's top crest (the two highest tiers) -------------------------

export function hasBannerCrest(tier: OrnamentTier): boolean {
  return tier === "noble" || tier === "divine";
}

export function BannerCrest({ tier }: { tier: OrnamentTier }) {
  const t = ORNAMENT_THEME[tier];
  const { id, m, g } = useIds();
  if (!hasBannerCrest(tier)) return null;
  return (
    <svg {...SVG_BASE} viewBox="0 0 60 24" className="block h-full w-full">
      <Defs id={id} tier={tier} />
      {tier === "noble" && (
        <g strokeLinejoin="round">
          <path d="M15 21 L12 7 L21.5 13.5 L30 3 L38.5 13.5 L48 7 L45 21 Z" fill={m} stroke={t.metalLo} strokeWidth="1.2" />
          <rect x="14" y="18" width="32" height="4.5" rx="1.6" fill={m} stroke={t.metalLo} strokeWidth="1" />
          <circle cx="30" cy="13" r="2.8" fill={g} stroke={t.metalLo} strokeWidth=".6" />
          <circle cx="21.5" cy="16.5" r="1.6" fill={g} />
          <circle cx="38.5" cy="16.5" r="1.6" fill={g} />
          <circle cx="12" cy="7" r="1.8" fill={t.accentHi} stroke={t.accentLo} strokeWidth=".5" />
          <circle cx="30" cy="3" r="1.9" fill={t.accentHi} stroke={t.accentLo} strokeWidth=".5" />
          <circle cx="48" cy="7" r="1.8" fill={t.accentHi} stroke={t.accentLo} strokeWidth=".5" />
        </g>
      )}
      {tier === "divine" && (
        <g style={{ filter: "drop-shadow(0 0 2px rgba(255,226,140,.9))" }}>
          <g stroke={t.metalHi} strokeWidth=".8" opacity=".85" strokeLinecap="round">
            <path d="M30 15 L16 9 M30 15 L44 9 M30 15 L20 4 M30 15 L40 4" />
          </g>
          <ellipse cx="30" cy="6" rx="15" ry="3.4" fill="none" stroke={t.metal} strokeWidth="2.4" />
          <ellipse cx="30" cy="6" rx="15" ry="3.4" fill="none" stroke="#fff" strokeWidth=".8" opacity=".8" />
          <path d={star(30, 15.5, 7.5, 2.2, 4)} fill={t.accentHi} stroke={t.metal} strokeWidth="1" />
          <circle cx="30" cy="15.5" r="1.6" fill={t.metal} />
        </g>
      )}
    </svg>
  );
}

// ---- The card's corner ----------------------------------------------------

export function CardCorner({ tier }: { tier: OrnamentTier }) {
  const t = ORNAMENT_THEME[tier];
  const { id, m, a, g } = useIds();
  // The band hugging the rounded corner: radius 72–88 around (130,130), i.e.
  // the card's edge (radius 80) ± 8.
  const bracket = "M42 156 L42 130 A88 88 0 0 1 130 42 L156 42 L156 58 L130 58 A72 72 0 0 0 58 130 L58 156 Z";
  return (
    <svg {...SVG_BASE} viewBox="0 0 160 160" className="block h-full w-full">
      <Defs id={id} tier={tier} />
      {tier === "earthen" && (
        <g strokeLinejoin="round">
          <path d={bracket} fill={m} stroke={t.metalLo} strokeWidth="2" />
          <polygon points="38,60 32,42 44,28 62,30 72,48 70,68 54,72" fill={a} stroke={t.accentLo} strokeWidth="2.4" />
          <path d="M44 34 L50 46 L46 60 M62 36 L58 48" fill="none" stroke={t.accentLo} strokeWidth="1.6" />
          <polygon points="22,40 26,28 36,26 38,38 30,44" fill={a} stroke={t.accentLo} strokeWidth="2" />
          {[
            [50, 146],
            [146, 50],
            [80, 66],
            [66, 80],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="4" fill={t.metalHi} stroke={t.metalLo} strokeWidth="1.2" />
          ))}
        </g>
      )}
      {tier === "verdant" && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path d="M54 158 L54 128 C54 86 86 54 128 54 L158 54" fill="none" stroke={t.accentLo} strokeWidth="5" />
          <path d="M54 158 L54 128 C54 86 86 54 128 54 L158 54" fill="none" stroke={t.metal} strokeWidth="2.4" />
          {[
            "translate(54 136) rotate(-150) scale(1.1)",
            "translate(136 54) rotate(-120) scale(1.1)",
            "translate(56 108) rotate(160) scale(.9)",
            "translate(108 56) rotate(-110) scale(.9)",
            "translate(66 66) rotate(-135) scale(2)",
            "translate(66 66) rotate(-165) scale(1.6)",
            "translate(66 66) rotate(-105) scale(1.6)",
          ].map((tf) => (
            <g key={tf} transform={tf}>
              <path d={LEAF} fill={a} stroke={t.accentLo} strokeWidth="1" />
              <path d="M2 0 L19 0" stroke={t.accentLo} strokeWidth=".6" opacity=".8" />
            </g>
          ))}
          <circle cx="64" cy="64" r="9" fill={g} stroke={t.metalLo} strokeWidth="2" />
          <circle cx="61.5" cy="60.5" r="2.4" fill="#fff" opacity=".75" />
        </g>
      )}
      {tier === "primal" && (
        <g strokeLinejoin="round">
          <path d={bracket} fill={m} stroke={t.metalLo} strokeWidth="2" />
          <path
            d="M48 150 l-4 -8 4 -8 -4 -8 4 -8 M150 48 l-8 -4 -8 4 -8 -4 -8 4"
            fill="none"
            stroke={t.metalLo}
            strokeWidth="2"
          />
          <path d="M72 54 C58 42 42 30 18 20 C32 38 44 52 54 70 Z" fill={a} stroke={t.accentLo} strokeWidth="1.8" />
          <path d="M84 50 C76 40 66 32 52 26 C60 36 66 44 70 56 Z" fill={a} stroke={t.accentLo} strokeWidth="1.6" />
          <path d="M50 84 C40 76 32 66 26 52 C36 60 44 66 56 70 Z" fill={a} stroke={t.accentLo} strokeWidth="1.6" />
          <path d="M40 30 l6 6 M32 24 l6 7" stroke={t.accentLo} strokeWidth="1.4" />
        </g>
      )}
      {tier === "noble" && (
        <g strokeLinejoin="round" strokeLinecap="round">
          {["", "matrix(0 1 1 0 0 0)"].map((tf) => (
            <g key={tf || "top"} transform={tf || undefined}>
              <path d="M62 50 C82 36 106 40 114 52 C120 62 108 70 102 62" fill="none" stroke={t.metalLo} strokeWidth="6" />
              <path d="M62 50 C82 36 106 40 114 52 C120 62 108 70 102 62" fill="none" stroke={m} strokeWidth="3.6" />
              <path d="M120 50 C132 40 146 42 156 50" fill="none" stroke={m} strokeWidth="3" />
              <circle cx="88" cy="38" r="3.6" fill={t.accentHi} stroke={t.accentLo} strokeWidth="1" />
            </g>
          ))}
          <path d="M62 62 C50 42 42 34 26 26 C34 42 42 50 62 62 Z" fill={m} stroke={t.metalLo} strokeWidth="1.6" />
          <path d="M74 48 L98 72 L74 96 L50 72 Z" fill={m} stroke={t.metalLo} strokeWidth="2" />
          <circle cx="74" cy="72" r="9" fill={g} stroke={t.metalLo} strokeWidth="1.4" />
          <circle cx="71" cy="68.5" r="2.4" fill="#fff" opacity=".8" />
        </g>
      )}
      {tier === "divine" && (
        <g strokeLinejoin="round" style={{ filter: "drop-shadow(0 0 3px rgba(255,226,140,.85))" }}>
          <g stroke={t.metalHi} strokeWidth="1.6" opacity=".8" strokeLinecap="round">
            <path d="M66 66 L20 36 M66 66 L36 20 M66 66 L26 66 M66 66 L66 26 M66 66 L30 30" />
          </g>
          {[
            ["translate(70 58) rotate(-8)", 66],
            ["translate(80 60) rotate(6)", 48],
            ["translate(58 70) rotate(98)", 66],
            ["translate(60 80) rotate(84)", 48],
          ].map(([tf, len]) => (
            <g key={String(tf)} transform={String(tf)}>
              <path d={feather(Number(len), 7)} fill={a} stroke={t.metal} strokeWidth="1.3" />
              <path d={`M3 0 L${Number(len) * 0.88} 0`} stroke={t.metal} strokeWidth=".8" opacity=".7" />
            </g>
          ))}
          <path d={star(62, 62, 26, 8, 8, -90)} fill={t.metalHi} stroke={t.metal} strokeWidth="1.4" />
          <circle cx="62" cy="62" r="8" fill={g} stroke={t.metal} strokeWidth="1.6" />
          <circle cx="59.5" cy="59" r="2.6" fill="#fff" />
        </g>
      )}
    </svg>
  );
}

// ---- The card's top crest -------------------------------------------------

export function CardCrest({ tier }: { tier: OrnamentTier }) {
  const t = ORNAMENT_THEME[tier];
  const { id, m, a, g } = useIds();
  return (
    <svg {...SVG_BASE} viewBox="0 0 120 36" className="block h-full w-full">
      <Defs id={id} tier={tier} />
      {tier === "earthen" && (
        <g strokeLinejoin="round">
          <polygon points="26,32 30,20 42,16 46,30" fill={a} stroke={t.accentLo} strokeWidth="1.4" />
          <polygon points="94,32 90,20 78,16 74,30" fill={a} stroke={t.accentLo} strokeWidth="1.4" />
          <path d="M45 34 L41 11 L79 11 L75 34 Z" fill={a} stroke={t.accentLo} strokeWidth="1.6" />
          <path d="M54 14 L57 22 L53 30 M66 16 L64 24" fill="none" stroke={t.accentLo} strokeWidth="1.1" />
          <rect x="39" y="7" width="42" height="6" rx="2" fill={m} stroke={t.metalLo} strokeWidth="1.2" />
          <circle cx="45" cy="10" r="1.6" fill={t.metalHi} />
          <circle cx="75" cy="10" r="1.6" fill={t.metalHi} />
        </g>
      )}
      {tier === "verdant" && (
        <g strokeLinejoin="round">
          {[-160, -128, -90, -52, -20].map((ang, i) => (
            <g key={ang} transform={`translate(60 30) rotate(${ang}) scale(${i === 2 ? 1.25 : 1.05})`}>
              <path d={LEAF} fill={a} stroke={t.accentLo} strokeWidth="1" />
              <path d="M2 0 L19 0" stroke={t.accentLo} strokeWidth=".6" opacity=".8" />
            </g>
          ))}
          <circle cx="60" cy="28" r="6.5" fill={g} stroke={t.metalLo} strokeWidth="1.5" />
          <circle cx="58" cy="25.8" r="1.8" fill="#fff" opacity=".75" />
        </g>
      )}
      {tier === "primal" && (
        <g strokeLinejoin="round">
          <path d="M53 29 C40 27 30 18 25 1 C35 13 44 19 56 21 Z" fill={a} stroke={t.accentLo} strokeWidth="1.3" />
          <path d="M67 29 C80 27 90 18 95 1 C85 13 76 19 64 21 Z" fill={a} stroke={t.accentLo} strokeWidth="1.3" />
          <path d="M33 11 l4 -2 M38 17 l4 -2 M87 11 l-4 -2 M82 17 l-4 -2" stroke={t.accentLo} strokeWidth="1" />
          <ellipse cx="60" cy="27" rx="13" ry="7.5" fill={m} stroke={t.metalLo} strokeWidth="1.3" />
          <path d="M51 27 l3 -3 3 3 3 -3 3 3 3 -3 3 3" fill="none" stroke={t.metalLo} strokeWidth="1.1" />
          <circle cx="60" cy="20.5" r="2.4" fill={g} />
        </g>
      )}
      {tier === "noble" && (
        <g strokeLinejoin="round">
          <path d="M35 31 L30 9 L46 19 L60 3 L74 19 L90 9 L85 31 Z" fill={m} stroke={t.metalLo} strokeWidth="1.5" />
          <rect x="34" y="27" width="52" height="7" rx="2.4" fill={m} stroke={t.metalLo} strokeWidth="1.3" />
          <circle cx="60" cy="19" r="4.6" fill={g} stroke={t.metalLo} strokeWidth=".8" />
          <circle cx="46" cy="25" r="2.8" fill={g} />
          <circle cx="74" cy="25" r="2.8" fill={g} />
          <circle cx="58.5" cy="17.4" r="1.3" fill="#fff" opacity=".8" />
          {[
            [30, 9],
            [60, 3],
            [90, 9],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="2.6" fill={t.accentHi} stroke={t.accentLo} strokeWidth=".7" />
          ))}
          {[42, 52, 68, 78].map((x) => (
            <circle key={x} cx={x} cy="30.5" r="1.3" fill={t.accentHi} />
          ))}
        </g>
      )}
      {tier === "divine" && (
        <g strokeLinejoin="round" style={{ filter: "drop-shadow(0 0 2.5px rgba(255,226,140,.9))" }}>
          <g stroke={t.metalHi} strokeWidth="1" opacity=".8" strokeLinecap="round">
            <path d="M60 20 L36 6 M60 20 L84 6 M60 20 L46 0 M60 20 L74 0" />
          </g>
          {[
            [-168, 32],
            [-150, 26],
            [-132, 18],
          ].map(([ang, len]) => (
            <g key={ang}>
              <g transform={`translate(52 26) rotate(${ang})`}>
                <path d={feather(len, 4.5)} fill={a} stroke={t.metal} strokeWidth="1" />
              </g>
              <g transform={`translate(68 26) rotate(${-180 - ang})`}>
                <path d={feather(len, 4.5)} fill={a} stroke={t.metal} strokeWidth="1" />
              </g>
            </g>
          ))}
          <ellipse cx="60" cy="7" rx="19" ry="4.4" fill="none" stroke={t.metal} strokeWidth="3" />
          <ellipse cx="60" cy="7" rx="19" ry="4.4" fill="none" stroke="#fff" strokeWidth="1" opacity=".85" />
          <path d={star(60, 21, 10, 3, 4)} fill={t.accentHi} stroke={t.metal} strokeWidth="1.2" />
          <circle cx="60" cy="21" r="3" fill={g} stroke={t.metal} strokeWidth=".8" />
        </g>
      )}
    </svg>
  );
}
