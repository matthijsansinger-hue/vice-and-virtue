"use client";

// Reading players' banner cosmetics (2026-12-18, migration 163): the banner
// colour (level), the ornament (highest rank) and the featured badges, from
// `profiles` (world-readable). Every screen that shows someone's banner or
// avatar card reads them through here, so they show the same everywhere.

import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { isColorTier, type ColorTier } from "./levelColors";
import { isOrnament, type OrnamentTier } from "./ornaments";

export type PlayerCosmetics = {
  color: ColorTier | null;
  ornament: OrnamentTier | null;
  badges: string[];
};

export const NO_COSMETICS: PlayerCosmetics = { color: null, ornament: null, badges: [] };

// From a profiles row. Retired ids (shop / pack / season colours) read as none.
export function cosmeticsOf(row: {
  banner_color?: string | null;
  banner_ornament?: string | null;
  featured_badges?: string[] | null;
} | null | undefined): PlayerCosmetics {
  if (!row) return NO_COSMETICS;
  return {
    color: isColorTier(row.banner_color) ? row.banner_color : null,
    ornament: isOrnament(row.banner_ornament) ? row.banner_ornament : null,
    badges: row.featured_badges ?? [],
  };
}

// Profiles rows for these accounts. `*` rather than a column list, so the
// read still works before migration 163 adds banner_ornament.
export async function fetchProfileRows(userIds: string[]): Promise<Record<string, Record<string, unknown>>> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) return {};
  const { data, error } = await supabase.from("profiles").select("*").in("id", ids);
  if (error) throw error;
  const out: Record<string, Record<string, unknown>> = {};
  for (const row of data ?? []) out[String(row.id)] = row as Record<string, unknown>;
  return out;
}

// Each account's cosmetics, by user id; null until loaded (or `waitMs` passed —
// then whatever arrived, so a slow read never holds a screen).
export function useCosmetics(userIds: string[], waitMs = 1500): Record<string, PlayerCosmetics> | null {
  const key = [...new Set(userIds.filter(Boolean))].sort().join(",");
  const [state, setState] = useState<{ key: string; map: Record<string, PlayerCosmetics> | null }>({
    key: "",
    map: {},
  });
  useEffect(() => {
    if (!key) return;
    let active = true;
    // Too slow: show everyone plain for now (the real picks replace it on arrival).
    const giveUp = setTimeout(() => {
      if (active) setState((s) => (s.key === key ? s : { key, map: {} }));
    }, waitMs);
    fetchProfileRows(key.split(","))
      .then((rows) => {
        if (!active) return;
        const map: Record<string, PlayerCosmetics> = {};
        for (const [id, row] of Object.entries(rows)) map[id] = cosmeticsOf(row);
        setState({ key, map });
      })
      .catch(() => {
        if (active) setState({ key, map: {} });
      });
    return () => {
      active = false;
      clearTimeout(giveUp);
    };
  }, [key, waitMs]);
  if (!key) return {};
  return state.key === key ? state.map : null;
}

// The highest rank tier this account ever reached (0 Earthen … 4 Divine), or
// null if it never played ranked — what unlocks ornaments. Null too before
// migration 163 adds the column.
export async function getPeakRankTier(userId: string): Promise<number | null> {
  const { data, error } = await supabase
    .from("account_ranked")
    .select("peak_tier_index")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  const v = (data as { peak_tier_index: number | null }).peak_tier_index;
  return v == null ? null : Number(v);
}
