// Banner colour = account progression (migration 080; reworked 2026-12-18,
// migration 163). One colour, worn by the player's name banner AND the frame
// of their avatar card. The five tiers reuse the badge tier names + palette and
// unlock by account level (mirror set_cosmetic_color in the SQL):
//   Earthen 10 / Verdant 20 / Primal 30 / Noble 40 / Divine 50
// The pick is stored on profiles.banner_color (null = the default night blue);
// the server checks it against the level. Colours can't be bought.
//
// The ornamentation (competitive prestige) is a separate pick: lib/ornaments.ts.
// Names are always the same cream with a dark shadow — custom name colours,
// the Mano shop colours and the pack / season-pass banners are retired (163).

import type { BadgeTier } from "./badges";

export type ColorTier = BadgeTier; // "earthen" | "verdant" | "primal" | "noble" | "divine"

// Low → high, matching the unlock ladder.
export const COLOR_TIER_ORDER: ColorTier[] = [
  "earthen",
  "verdant",
  "primal",
  "noble",
  "divine",
];

export const COLOR_TIER_LABEL: Record<ColorTier, string> = {
  earthen: "Earthen",
  verdant: "Verdant",
  primal: "Primal",
  noble: "Noble",
  divine: "Divine",
};

export const BANNER_COLOR_UNLOCK: Record<ColorTier, number> = {
  earthen: 10,
  verdant: 20,
  primal: 30,
  noble: 40,
  divine: 50,
};

// Banner background per tier — a rich dark gradient so the cream name reads.
export const BANNER_BG: Record<ColorTier, string> = {
  earthen: "linear-gradient(170deg,#6e5132,#3a2917)",
  verdant: "linear-gradient(170deg,#356b33,#163016)",
  primal: "linear-gradient(170deg,#a8431a,#4a1608)",
  noble: "linear-gradient(170deg,#5e3a8a,#27123c)",
  divine: "linear-gradient(170deg,#a07d20,#5a440f)",
};

// A bright text colour per tier, for tier-coloured labels (the Soul Fragment
// reward's rarity). Not a name colour: names are always NAME_STYLE.
export const TIER_TEXT_COLOR: Record<ColorTier, string> = {
  earthen: "#d8a86a",
  verdant: "#74d074",
  primal: "#ff9a52",
  noble: "#c79bf0",
  divine: "#ffd75e",
};
export const TIER_TEXT_SHADOW = "0 1px 2px rgba(0,0,0,0.7)";

// No colour equipped: the game's night blue (the hub's night panels).
export const DEFAULT_BANNER_BG = "linear-gradient(170deg,#302c63,#171538)";

// The one name colour: cream with a dark shadow, legible on every banner.
export const NAME_STYLE = {
  color: "var(--color-cream)",
  textShadow: "0 1px 2px rgba(0,0,0,.75), 0 0 6px rgba(0,0,0,.35)",
} as const;

export function isColorTier(x: string | null | undefined): x is ColorTier {
  return (
    x === "earthen" ||
    x === "verdant" ||
    x === "primal" ||
    x === "noble" ||
    x === "divine"
  );
}

// The banner/card base for a stored colour id. Anything that isn't one of the
// five tiers (a retired shop / pack colour, an old client's write) is the default.
export function bannerBase(id: string | null | undefined): string {
  return isColorTier(id) ? BANNER_BG[id] : DEFAULT_BANNER_BG;
}

// The tiers a given account level has unlocked, for the customizer.
export function unlockedBannerTiers(level: number): Set<ColorTier> {
  return new Set(COLOR_TIER_ORDER.filter((t) => level >= BANNER_COLOR_UNLOCK[t]));
}
