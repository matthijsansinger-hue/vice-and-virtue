// Assembling the set of earned badge ids for a user (badges = derived stats +
// account age). The badges for single events (kills, prison, friends, Discord)
// were removed on 2026-12-19; the server still records their keys in
// user_achievements, but nothing reads them.

import { supabase } from "./supabase";
import { BADGES, computeEarnedBadgeIds, type BadgeDef } from "./badges";
import type { UserStats } from "./stats";
import type { GameResult } from "./types";

// Roll a set of game_results rows up into the stats shape badges need.
function rollupStats(rows: GameResult[]): UserStats {
  const totalGames = rows.length;
  const totalWins = rows.filter((r) => r.won).length;
  const byRole = new Map<string, { played: number; won: number }>();
  for (const r of rows) {
    if (!r.role) continue;
    const e = byRole.get(r.role) ?? { played: 0, won: 0 };
    e.played += 1;
    if (r.won) e.won += 1;
    byRole.set(r.role, e);
  }
  return {
    totalGames,
    totalWins,
    winRate: totalGames ? totalWins / totalGames : 0,
    perRole: [...byRole.entries()].map(([role, v]) => ({ role, ...v })),
    recent: rows.slice(0, 5),
  };
}

// Host-side: grant achievement keys to any players (used when resolving
// in-game events). Goes through a SECURITY DEFINER function since normal
// RLS only lets a user write their own. Best-effort — never throws so it
// can't block game resolution.
export async function grantAchievements(
  awards: { userId: string; key: string }[]
): Promise<void> {
  if (awards.length === 0) return;
  const { error } = await supabase.rpc("grant_achievements", {
    p_awards: awards.map((a) => ({ u: a.userId, k: a.key })),
  });
  if (error) console.error("grant_achievements failed", error);
}

// Badges newly earned because of one specific game (this room). Diffs
// the current earned set against what it would be WITHOUT this game's results.
// Returns [] for guests or on error.
export async function getNewlyEarnedBadges(
  userId: string,
  accountCreatedAt: string,
  roomId: string
): Promise<BadgeDef[]> {
  const { data, error } = await supabase
    .from("game_results")
    .select("*")
    .eq("user_id", userId);
  if (error) throw error;

  const allRows = (data ?? []) as GameResult[];
  const current = computeEarnedBadgeIds({ stats: rollupStats(allRows), accountCreatedAt });
  const before = computeEarnedBadgeIds({
    stats: rollupStats(allRows.filter((r) => r.room_id !== roomId)),
    accountCreatedAt,
  });

  return BADGES.filter((b) => current.has(b.id) && !before.has(b.id));
}
