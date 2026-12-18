// Worldwide leaderboard: the highest ranked players (Matthijs, 2026-12-13: "not
// the total amount of wins is shown, but the person with the highest rank +
// elo"). The order is the ranked ladder's: tier, then division, then points.
// Only accounts that have a rank are on it, so not those still playing their five
// placement games.
//
// Both tables are readable by everyone, so this needs no database function (the
// old `leaderboard_top_wins`, db/040, is unused now).

import { supabase } from "./supabase";
import { PLACEMENT_GAMES } from "./ranked";
import { normalizeCharacter, randomCharacter, type CharacterConfig } from "./character";

export type LeaderboardEntry = {
  user_id: string;
  username: string;
  appearance: CharacterConfig | null;
  featured_badges: string[];
  banner_color: string | null; // equipped banner colour (level), or null
  banner_ornament: string | null; // equipped ornament (highest rank), or null
  place: number; // 1 = the top; players with the same rank and points share a place
  tierIndex: number; // 0 Earthen .. 4 Divine
  division: number; // 1 (top) .. 3 (bottom)
  points: number; // 0..100 within the division
};

export async function getLeaderboard(limit = 10): Promise<LeaderboardEntry[]> {
  const { data: ranks, error } = await supabase
    .from("account_ranked")
    .select("user_id, tier_index, division, points")
    .gte("games", PLACEMENT_GAMES)
    .order("tier_index", { ascending: false })
    .order("division", { ascending: true })
    .order("points", { ascending: false })
    // Same rank and points: a fixed order, so the list doesn't shuffle.
    .order("wins", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw error;
  if (!ranks || ranks.length === 0) return [];

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("*") // * : still works before migration 163 adds banner_ornament
    .in("id", ranks.map((r) => r.user_id));
  if (profilesError) throw profilesError;
  const byId = new Map((profiles ?? []).map((p) => [p.id as string, p]));

  const entries: LeaderboardEntry[] = [];
  for (const r of ranks) {
    const p = byId.get(r.user_id);
    if (!p) continue;
    const prev = entries[entries.length - 1];
    const points = Number(r.points); // numeric: steps of 2.5
    const tied =
      prev && prev.tierIndex === r.tier_index && prev.division === r.division && prev.points === points;
    entries.push({
      user_id: r.user_id,
      username: p.username,
      appearance: p.appearance ? normalizeCharacter(p.appearance) : randomCharacter(r.user_id),
      featured_badges: p.featured_badges ?? [],
      banner_color: p.banner_color ?? null,
      banner_ornament: p.banner_ornament ?? null,
      place: tied ? prev.place : entries.length + 1,
      tierIndex: r.tier_index,
      division: r.division,
      points,
    });
  }
  return entries;
}
