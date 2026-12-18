// Ranked ladder: five tiers (Earthen < Verdant < Primal < Noble < Divine),
// three divisions each (Division 1 highest), 100 points per division. Point
// changes + promotion/demotion happen server-side in apply_ranked_results
// (see db/051_ranked.sql). The first five ranked games are placement games: no
// rank until the fifth, then one by how many were won (db/164); this file is
// typed wrappers, the tier mapping, and the shared tunable constants.

import { supabase } from "./supabase";

// ---- Tunable point math (mirror the SQL in db/164_placement_games.sql) -------------
export const RANK_WIN_BASE = 20; // base points for a win
export const RANK_LOSS_BASE = 15; // base points lost on a loss
export const RANK_PER_DIFF = 2.5; // ± per 1-player Vice/Virtue remaining gap
export const RANK_DEMOTE_LANDING = 75; // points you land on after a demotion
export const PLACEMENT_GAMES = 5; // ranked games before you get a rank

// Tiers low -> high; tier_index in the DB is the array index (0..4). The keys
// name the rank pictures (components/RankIcon.tsx).
export const RANK_TIER_KEYS = [
  "earthen",
  "verdant",
  "primal",
  "noble",
  "divine",
] as const;
export type RankTierKey = (typeof RANK_TIER_KEYS)[number];
export const RANK_TIER_NAMES = [
  "Earthen",
  "Verdant",
  "Primal",
  "Noble",
  "Divine",
];

export type Rank = {
  tierIndex: number; // 0 Earthen .. 4 Divine
  division: number; // 1 (top) .. 3 (bottom)
};

export type RankedState = Rank & {
  points: number; // 0..100 within the division
  games: number;
  wins: number;
  peak: Rank | null; // the highest rank ever held (db/163); null = none yet
};

function clampTier(i: number): number {
  return Math.max(0, Math.min(RANK_TIER_KEYS.length - 1, Math.floor(i || 0)));
}

export function tierKey(tierIndex: number): RankTierKey {
  return RANK_TIER_KEYS[clampTier(tierIndex)];
}

export function tierName(tierIndex: number): string {
  return RANK_TIER_NAMES[clampTier(tierIndex)];
}

// Still playing placement games? Then tier, division and points mean nothing yet.
export function inPlacement(state: RankedState): boolean {
  return state.games < PLACEMENT_GAMES;
}

// "Primal 2"
export function rankLabel(rank: Rank): string {
  return `${tierName(rank.tierIndex)} ${rank.division}`;
}

// The rank to show: null until the placement games are done.
export function currentRank(state: RankedState): Rank | null {
  return inPlacement(state) ? null : { tierIndex: state.tierIndex, division: state.division };
}

// One step up the ladder, or null at the very top.
export function nextRank(rank: Rank): Rank | null {
  if (rank.division > 1) return { tierIndex: rank.tierIndex, division: rank.division - 1 };
  if (rank.tierIndex < RANK_TIER_KEYS.length - 1) return { tierIndex: rank.tierIndex + 1, division: 3 };
  return null;
}

// Higher = better: tier first, then division.
function rankOrder(rank: Rank): number {
  return rank.tierIndex * 3 + (3 - rank.division);
}

// Point change previews (the server is authoritative; these are for UI copy).
export function rankWinDelta(diff: number): number {
  return RANK_WIN_BASE + RANK_PER_DIFF * Math.max(0, diff);
}
export function rankLossDelta(diff: number): number {
  return -(RANK_LOSS_BASE + RANK_PER_DIFF * Math.max(0, diff));
}

const DEFAULT_RANK: RankedState = {
  tierIndex: 0,
  division: 3,
  points: 0,
  games: 0,
  wins: 0,
  peak: null,
};

// Read a given account's ladder position (account_ranked is world-readable).
// Throws when the read fails, so nobody is shown as "no rank" by mistake.
export async function getRankedFor(userId: string): Promise<RankedState> {
  const { data, error } = await supabase
    .from("account_ranked")
    .select("tier_index, division, points, games, wins, peak_tier_index, peak_division")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  const r = data as {
    tier_index: number;
    division: number;
    points: number;
    games: number;
    wins: number;
    peak_tier_index: number | null;
    peak_division: number | null;
  } | null;
  if (!r) return { ...DEFAULT_RANK };
  const state: RankedState = {
    tierIndex: r.tier_index ?? 0,
    division: r.division ?? 3,
    points: Number(r.points ?? 0),
    games: r.games ?? 0,
    wins: r.wins ?? 0,
    peak: null,
  };
  // No rank yet means no highest rank either: accounts that played ranked before
  // the placement games existed still have the old starting rank recorded.
  const now = currentRank(state);
  if (now) {
    const peak =
      r.peak_tier_index == null ? now : { tierIndex: r.peak_tier_index, division: r.peak_division ?? 3 };
    state.peak = rankOrder(peak) >= rankOrder(now) ? peak : now;
  }
  return state;
}

// The current user's ladder position, or null when signed out.
export async function getMyRanked(): Promise<RankedState | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return getRankedFor(user.id);
}

// Host-side, on game-over of a ranked room: move each account player's rank.
// Mirrors grant_match_rewards — bypasses RLS, idempotent per (user, room).
export async function applyRankedResults(
  roomId: string,
  results: { u: string; won: boolean; diff: number }[]
): Promise<void> {
  if (results.length === 0) return;
  const { error } = await supabase.rpc("apply_ranked_results", {
    p_room_id: roomId,
    p_results: results,
  });
  if (error) throw error;
}
