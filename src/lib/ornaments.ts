// Banner ornamentation = competitive prestige (2026-12-18, migration 163).
// One ornament theme per rank tier, worn by the name banner AND the avatar card
// (one pick: profiles.banner_ornament). A tier unlocks once the player's
// HIGHEST rank ever (account_ranked.peak_tier_index) reaches it, and with it
// every lower tier. By tier, not division; demotions and season resets never
// take it back. Ornaments can't be bought. The server checks every equip
// (set_banner_ornament).
//
// This file is the shared config — palette, the surface texture, the
// decorative pattern, the border and the highlight per tier. The drawings
// (end caps, corners, crests) are in components/cosmetics/ornamentArt.tsx and
// the layers are put together by components/cosmetics/BannerOrnament.tsx and
// AvatarCard.tsx. Everything is transparent overlays over the banner colour,
// so any colour × any ornament works without a picture per combination.

import { COLOR_TIER_ORDER, COLOR_TIER_LABEL, type ColorTier } from "./levelColors";

export type OrnamentTier = ColorTier;

export const ORNAMENT_ORDER: OrnamentTier[] = COLOR_TIER_ORDER;
export const ORNAMENT_LABEL: Record<OrnamentTier, string> = COLOR_TIER_LABEL;

// The rank tier (account_ranked.tier_index) that unlocks each ornament.
export const ORNAMENT_RANK_INDEX: Record<OrnamentTier, number> = {
  earthen: 0,
  verdant: 1,
  primal: 2,
  noble: 3,
  divine: 4,
};

export function isOrnament(x: string | null | undefined): x is OrnamentTier {
  return !!x && x in ORNAMENT_RANK_INDEX;
}

// Unlocked by the highest rank tier ever reached (null = never played ranked).
export function unlockedOrnaments(peakTierIndex: number | null): Set<OrnamentTier> {
  if (peakTierIndex == null) return new Set();
  return new Set(ORNAMENT_ORDER.filter((t) => ORNAMENT_RANK_INDEX[t] <= peakTierIndex));
}

// ---- The look of each tier ------------------------------------------------

export type OrnamentTheme = {
  // Metal / trim colours used by the drawings and the borders.
  metal: string;
  metalHi: string;
  metalLo: string;
  // The tier's own material (stone, leaf, bone, amethyst, pearl).
  accent: string;
  accentHi: string;
  accentLo: string;
  gem: string;
  gemHi: string;
  // Surface texture: a tiling SVG, blended over the colour.
  texture: { image: string; size: string; opacity: number; blend: "overlay" | "soft-light" | "screen" | "multiply" };
  // Decorative pattern: a CSS `background` shorthand over the texture.
  pattern: { image: string; opacity: number; blend: "overlay" | "soft-light" | "screen" | "multiply" | "normal" };
  // The border: inset strokes (inside the shape) + an optional outer glow.
  border: string;
  glow?: string;
  // The highlight: a sheen over the surface.
  highlight: string;
};

function svgTile(w: number, h: number, inner: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const SHEEN = "linear-gradient(180deg, rgba(255,255,255,.2) 0%, rgba(255,255,255,.04) 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.16) 100%)";

export const ORNAMENT_THEME: Record<OrnamentTier, OrnamentTheme> = {
  // Brown stone, cracks, rocks, bronze.
  earthen: {
    metal: "#a8743c",
    metalHi: "#e2b276",
    metalLo: "#5a3816",
    accent: "#7d6c58",
    accentHi: "#a8967e",
    accentLo: "#3e3327",
    gem: "#c58a4a",
    gemHi: "#f0c48a",
    texture: {
      image: svgTile(
        56,
        56,
        `<g fill="none" stroke="#000" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round">` +
          `<path d="M0 14 L9 17 L13 27 L24 29 L27 38"/><path d="M33 0 L36 9 L47 13 L56 12"/>` +
          `<path d="M20 56 L23 47 L35 45 L41 52"/><path d="M47 30 L52 36 L56 35"/></g>` +
          `<g fill="#fff" fill-opacity=".35"><circle cx="6" cy="40" r="1"/><circle cx="30" cy="20" r=".8"/>` +
          `<circle cx="46" cy="44" r="1.1"/><circle cx="16" cy="6" r=".7"/></g>`
      ),
      size: "56px 56px",
      opacity: 0.55,
      blend: "overlay",
    },
    pattern: { image: "linear-gradient(0deg, rgba(20,12,4,.35), rgba(20,12,4,0) 55%)", opacity: 1, blend: "normal" },
    border: "inset 0 0 0 2px #a8743c, inset 0 0 0 3px rgba(32,20,8,.65)",
    highlight: SHEEN,
  },
  // Green leaves, vines, moss, emerald.
  verdant: {
    metal: "#5f9a4c",
    metalHi: "#b9e59a",
    metalLo: "#244a1d",
    accent: "#3f8f3a",
    accentHi: "#7fcf5c",
    accentLo: "#1d4a1a",
    gem: "#19b87a",
    gemHi: "#8ff5c8",
    texture: {
      image: svgTile(
        48,
        48,
        `<g fill="#fff" fill-opacity=".45"><path d="M8 12 q5 -6 10 0 q-5 6 -10 0z"/>` +
          `<path d="M30 34 q5 -6 10 0 q-5 6 -10 0z" transform="rotate(-35 35 34)"/>` +
          `<path d="M34 6 q4 -5 8 0 q-4 5 -8 0z" transform="rotate(40 38 6)"/></g>` +
          `<g fill="#000" fill-opacity=".35"><circle cx="20" cy="28" r="1.3"/><circle cx="6" cy="38" r="1"/>` +
          `<circle cx="44" cy="22" r="1"/><circle cx="24" cy="44" r=".8"/></g>`
      ),
      size: "48px 48px",
      opacity: 0.45,
      blend: "soft-light",
    },
    pattern: {
      image:
        "radial-gradient(ellipse 22% 90% at 0% 50%, rgba(110,200,90,.38), rgba(110,200,90,0)), " +
        "radial-gradient(ellipse 22% 90% at 100% 50%, rgba(110,200,90,.38), rgba(110,200,90,0))",
      opacity: 1,
      blend: "soft-light",
    },
    border: "inset 0 0 0 2px #4f8f3f, inset 0 0 0 3px rgba(190,240,160,.4)",
    highlight: SHEEN,
  },
  // Orange: scales and fur, claw marks, fangs, horns and bone, tribal, copper.
  primal: {
    metal: "#c56a2c",
    metalHi: "#f3a868",
    metalLo: "#5e240a",
    accent: "#efe2c4",
    accentHi: "#fffaf0",
    accentLo: "#a8956d",
    gem: "#e0632a",
    gemHi: "#ffc08a",
    texture: {
      image: svgTile(
        32,
        24,
        `<g fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1">` +
          `<path d="M0 12 a8 8 0 0 1 16 0 a8 8 0 0 1 16 0"/>` +
          `<path d="M-8 24 a8 8 0 0 1 16 0 a8 8 0 0 1 16 0 a8 8 0 0 1 16 0"/>` +
          `<path d="M-8 0 a8 8 0 0 1 16 0 a8 8 0 0 1 16 0 a8 8 0 0 1 16 0"/></g>` +
          `<g fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".8">` +
          `<path d="M2 10 a6 6 0 0 1 12 0"/><path d="M18 10 a6 6 0 0 1 12 0"/></g>`
      ),
      size: "28px 21px",
      opacity: 0.5,
      blend: "overlay",
    },
    // Three claw marks, slanted, in the right-hand part.
    pattern: {
      image: svgTile(
        60,
        40,
        `<g fill="none" stroke="#1a0802" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round">` +
          `<path d="M20 6 L34 34"/><path d="M29 4 L43 32"/><path d="M38 6 L50 30"/></g>` +
          `<g fill="none" stroke="#ffd0a0" stroke-opacity=".35" stroke-width="1" stroke-linecap="round">` +
          `<path d="M21.5 6 L35.5 34"/><path d="M30.5 4 L44.5 32"/><path d="M39.5 6 L51.5 30"/></g>`
      ) + " right 30% center / auto 74% no-repeat",
      opacity: 0.9,
      blend: "normal",
    },
    border: "inset 0 0 0 2px #c56a2c, inset 0 0 0 3px rgba(245,232,200,.55)",
    highlight: SHEEN,
  },
  // Purple: filigree, engraved metal, crowns, amethysts, heraldry.
  noble: {
    metal: "#e3b510",
    metalHi: "#fff1a8",
    metalLo: "#7a5806",
    accent: "#c9c3dc",
    accentHi: "#f4f0ff",
    accentLo: "#6f6788",
    gem: "#9b59d6",
    gemHi: "#e2c2ff",
    texture: {
      image: svgTile(
        36,
        36,
        `<g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".9">` +
          `<path d="M18 2 L34 18 L18 34 L2 18 Z"/>` +
          `<path d="M18 10 q4 4 0 8 q-4 -4 0 -8z M18 18 q4 4 0 8 q-4 -4 0 -8z"/></g>` +
          `<g fill="#fff" fill-opacity=".45"><circle cx="0" cy="0" r="1.4"/><circle cx="36" cy="0" r="1.4"/>` +
          `<circle cx="0" cy="36" r="1.4"/><circle cx="36" cy="36" r="1.4"/></g>`
      ),
      size: "30px 30px",
      opacity: 0.32,
      blend: "soft-light",
    },
    pattern: {
      image: "repeating-linear-gradient(90deg, rgba(255,255,255,.07) 0 2px, rgba(255,255,255,0) 2px 9px)",
      opacity: 1,
      blend: "overlay",
    },
    border:
      "inset 0 0 0 2px #e3b510, inset 0 0 0 3px rgba(45,14,70,.85), inset 0 0 0 4px rgba(205,165,255,.6)",
    highlight: SHEEN,
  },
  // White and gold: wings, rays, halo, stars, marble, pearls, radiance.
  divine: {
    metal: "#f2c94c",
    metalHi: "#fff7d2",
    metalLo: "#9c7414",
    accent: "#fbfaf4",
    accentHi: "#ffffff",
    accentLo: "#cfc6b2",
    gem: "#f6f1e6",
    gemHi: "#ffffff",
    texture: {
      image: svgTile(
        64,
        64,
        `<g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round">` +
          `<path d="M0 20 C14 16 18 30 32 26 S52 34 64 28"/><path d="M0 50 C10 46 22 56 36 52 S56 58 64 54"/>` +
          `<path d="M20 0 C22 8 18 14 24 22"/></g>` +
          `<g fill="#fff" fill-opacity=".8"><path d="M46 10 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2z"/>` +
          `<path d="M12 36 l.9 2.2 2.2 .9 -2.2 .9 -.9 2.2 -.9 -2.2 -2.2 -.9 2.2 -.9z"/>` +
          `<circle cx="54" cy="42" r=".9"/><circle cx="30" cy="60" r=".8"/></g>`
      ),
      size: "64px 64px",
      opacity: 0.6,
      blend: "soft-light",
    },
    pattern: {
      image:
        "repeating-conic-gradient(from 0deg at 50% -20%, rgba(255,248,215,.13) 0deg 3deg, rgba(255,248,215,0) 3deg 10deg)",
      opacity: 1,
      blend: "screen",
    },
    border:
      "inset 0 0 0 2px #f2c94c, inset 0 0 0 3px rgba(255,255,255,.85), inset 0 0 10px rgba(255,240,190,.35)",
    glow: "0 0 10px rgba(255,226,140,.55), 0 0 22px rgba(255,236,180,.25)",
    highlight:
      "linear-gradient(180deg, rgba(255,255,255,.3) 0%, rgba(255,255,255,.06) 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.1) 100%)",
  },
};

// The plain border for a banner / card with no ornament.
export const DEFAULT_BORDER = "inset 0 0 0 1px rgba(227,181,16,.55)";
