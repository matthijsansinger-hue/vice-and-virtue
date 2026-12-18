// Banner ornamentation = competitive prestige (2026-12-18, migration 163).
// One ornament theme per rank tier, worn by the name banner AND the avatar card
// (one pick: profiles.banner_ornament). A tier unlocks once the player's
// HIGHEST rank ever (account_ranked.peak_tier_index) reaches it, and with it
// every lower tier. By tier, not division; demotions and season resets never
// take it back. Ornaments can't be bought. The server checks every equip
// (set_banner_ornament).
//
// This file holds the rules. The look (2026-12-18: the artist's frames, one
// banner frame and one portrait frame per tier) is in lib/frames.ts, drawn by
// components/cosmetics/NameBanner.tsx and AvatarCard.tsx. The frames' windows
// are see-through over the banner colour, so any colour x any ornament works
// without a picture per combination.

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
