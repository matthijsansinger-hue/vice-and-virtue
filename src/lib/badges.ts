// The badge catalog. Badges are grouped into five tiers (highest to
// lowest): Divine, Noble, Primal, Verdant, Earthen. Each badge has an
// earn condition evaluated against a player's stats + account age.

import { ROLES } from "./roles";
import type { UserStats } from "./stats";

export type BadgeTier = "divine" | "noble" | "primal" | "verdant" | "earthen";

// Rank order, highest first.
export const TIER_ORDER: BadgeTier[] = [
  "divine",
  "noble",
  "primal",
  "verdant",
  "earthen",
];

export const TIER_META: Record<
  BadgeTier,
  { label: string; gradient: string; ring: string; text: string; glow?: string }
> = {
  divine: {
    label: "Divine",
    gradient: "linear-gradient(135deg,#fff7d6,#e9c64a)",
    ring: "#fffbe6",
    text: "#4e3624",
    glow: "0 0 14px rgba(227,181,16,0.75)",
  },
  noble: {
    label: "Noble",
    gradient: "linear-gradient(135deg,#7b4bb0,#3a1857)",
    ring: "#e3b510",
    text: "#ffefc5",
    glow: "0 0 10px rgba(123,75,176,0.55)",
  },
  primal: {
    label: "Primal",
    gradient: "linear-gradient(135deg,#d4551f,#6e1d0c)",
    ring: "#f3a05a",
    text: "#fff",
  },
  verdant: {
    label: "Verdant",
    gradient: "linear-gradient(135deg,#4f9d4f,#1e3d1e)",
    ring: "#8fd98f",
    text: "#fff",
  },
  earthen: {
    label: "Earthen",
    gradient: "linear-gradient(135deg,#7a5a3f,#3e2c1c)",
    ring: "#a8825f",
    text: "#ffefc5",
  },
};

// Launch day. While this is null the game is pre-release, so every account
// qualifies for the Founder badge. Set it to an ISO date at launch and the
// badge closes on its own — no migration, no backfill.
export const RELEASE_DATE: string | null = null;

type BadgeCond =
  | { kind: "before_release" } // had an account before launch day
  | { kind: "games_played"; n: number }
  | { kind: "games_won"; n: number }
  | { kind: "role_wins"; role: string; n: number };

export type BadgeDef = {
  id: string;
  tier: BadgeTier;
  name: string;
  description: string;
  cond: BadgeCond;
  roleId?: string; // shows this role's head in the tier's frame
  art?: string; // the whole badge drawn, frame included: public/badges/<art>.webp
};

// Per-role win badges: one threshold per tier.
const ROLE_THRESHOLDS: { n: number; tier: BadgeTier }[] = [
  { n: 1, tier: "earthen" },
  { n: 5, tier: "verdant" },
  { n: 15, tier: "primal" },
  { n: 40, tier: "noble" },
  { n: 100, tier: "divine" },
];

function roleBadges(): BadgeDef[] {
  const out: BadgeDef[] = [];
  // Every role gets the per-tier win-badge matrix — including anomaly roles
  // (the Wandering Soul). Roles without tier-tinted badge-icon art fall back to
  // their plain role-icon head in the medallion (see BadgesShowcase).
  for (const role of Object.values(ROLES)) {
    for (const { n, tier } of ROLE_THRESHOLDS) {
      out.push({
        id: `role_${role.id}_${n}`,
        tier,
        name: role.name,
        description: `Win ${n} game${n === 1 ? "" : "s"} as ${role.name}.`,
        cond: { kind: "role_wins", role: role.id, n },
        roleId: role.id,
      });
    }
  }
  return out;
}

// One picture per threshold, with the number drawn in it: the thresholds and
// tiers follow the art (2026-12-19). Ids are stored in featured_badges.
const MISC_BADGES: BadgeDef[] = [
  // Open to EVERY pre-launch account (wishlist on Steam or sign up on the
  // site), not just the first 19. The id is deliberately unchanged: it's stored
  // in profiles.featured_badges, so renaming it would blank the showcase of
  // everyone already wearing it.
  { id: "first_95", tier: "divine", name: "Founder", description: "Create an account before the game launches.", cond: { kind: "before_release" }, art: "founder" },

  // Games won
  { id: "win_game", tier: "earthen", name: "First Victory", description: "Win a game.", cond: { kind: "games_won", n: 1 }, art: "wins-1" },
  { id: "wins_50", tier: "verdant", name: "Proven", description: "Win 50 games in total.", cond: { kind: "games_won", n: 50 }, art: "wins-50" },
  { id: "wins_100", tier: "primal", name: "Conqueror", description: "Win 100 games in total.", cond: { kind: "games_won", n: 100 }, art: "wins-100" },
  { id: "wins_200", tier: "noble", name: "Champion", description: "Win 200 games in total.", cond: { kind: "games_won", n: 200 }, art: "wins-200" },
  { id: "wins_500", tier: "divine", name: "Legend", description: "Win 500 games in total.", cond: { kind: "games_won", n: 500 }, art: "wins-500" },

  // Games played
  { id: "finish_game", tier: "earthen", name: "First Steps", description: "Finish a game.", cond: { kind: "games_played", n: 1 }, art: "games-1" },
  { id: "plays_50", tier: "verdant", name: "Seasoned", description: "Play 50 games in total.", cond: { kind: "games_played", n: 50 }, art: "games-50" },
  { id: "plays_100", tier: "primal", name: "Centurion", description: "Play 100 games in total.", cond: { kind: "games_played", n: 100 }, art: "games-100" },
  { id: "plays_200", tier: "noble", name: "Veteran", description: "Play 200 games in total.", cond: { kind: "games_played", n: 200 }, art: "games-200" },
  { id: "plays_500", tier: "divine", name: "Eternal", description: "Play 500 games in total.", cond: { kind: "games_played", n: 500 }, art: "games-500" },
];

export const BADGES: BadgeDef[] = [...MISC_BADGES, ...roleBadges()];

export const BADGES_BY_TIER: Record<BadgeTier, BadgeDef[]> = {
  divine: BADGES.filter((b) => b.tier === "divine"),
  noble: BADGES.filter((b) => b.tier === "noble"),
  primal: BADGES.filter((b) => b.tier === "primal"),
  verdant: BADGES.filter((b) => b.tier === "verdant"),
  earthen: BADGES.filter((b) => b.tier === "earthen"),
};

// The badges a player wears by their name, from profiles.featured_badges: up to
// two. Ids of badges that no longer exist are dropped.
export function featuredBadgeDefs(ids: string[] | null | undefined): BadgeDef[] {
  return (ids ?? [])
    .map((id) => BADGES.find((b) => b.id === id))
    .filter((b): b is BadgeDef => !!b)
    .slice(0, 2);
}

// Inputs needed to evaluate every badge condition.
export type BadgeContext = {
  stats: UserStats;
  // ISO timestamp of when this account was created, for the pre-launch badge.
  accountCreatedAt: string | null;
};

function roleWins(stats: UserStats): Record<string, number> {
  const m: Record<string, number> = {};
  for (const r of stats.perRole) m[r.role] = r.won;
  return m;
}

export function isBadgeEarned(badge: BadgeDef, ctx: BadgeContext): boolean {
  const c = badge.cond;
  switch (c.kind) {
    case "before_release":
      // Before launch RELEASE_DATE is null and everyone with an account earns
      // it — that IS the offer. Setting the date at launch freezes it: accounts
      // created afterwards no longer qualify, and nobody already holding it
      // loses it, because their created_at doesn't change.
      if (!RELEASE_DATE) return ctx.accountCreatedAt !== null;
      return ctx.accountCreatedAt !== null && ctx.accountCreatedAt < RELEASE_DATE;
    case "games_played":
      return ctx.stats.totalGames >= c.n;
    case "games_won":
      return ctx.stats.totalWins >= c.n;
    case "role_wins":
      return (roleWins(ctx.stats)[c.role] ?? 0) >= c.n;
  }
}

export function computeEarnedBadgeIds(ctx: BadgeContext): Set<string> {
  return new Set(BADGES.filter((b) => isBadgeEarned(b, ctx)).map((b) => b.id));
}

// --- Categorization + progress (for the profile badge UI) ---

export type BadgeCategory = "character" | "milestone" | "goal";

// How a badge is surfaced on the profile:
//  - character: per-role win badge → shown in the role's popup with progress
//  - milestone: total wins / total games → shown with progress
//  - goal: always visible, even when locked (Founder)
export function badgeCategory(b: BadgeDef): BadgeCategory {
  if (b.roleId) return "character";
  const c = b.cond;
  if (c.kind === "games_won" || c.kind === "games_played") return "milestone";
  return "goal";
}

// The numeric threshold behind a count-based badge, or null.
function condThreshold(b: BadgeDef): number | null {
  const c = b.cond;
  if (
    c.kind === "role_wins" ||
    c.kind === "games_won" ||
    c.kind === "games_played"
  ) {
    return c.n;
  }
  return null;
}

export type BadgeProgress = {
  earned: BadgeDef[]; // earned thresholds, ascending
  next: BadgeDef | null; // the next unearned threshold (null if maxed)
  current: number; // current count
  target: number | null; // next threshold value (null if maxed)
};

function progressOver(badges: BadgeDef[], value: number): BadgeProgress {
  const sorted = [...badges].sort(
    (a, b) => (condThreshold(a) ?? 0) - (condThreshold(b) ?? 0)
  );
  const earned = sorted.filter((b) => value >= (condThreshold(b) ?? Infinity));
  const next =
    sorted.find((b) => value < (condThreshold(b) ?? Infinity)) ?? null;
  return {
    earned,
    next,
    current: value,
    target: next ? condThreshold(next) : null,
  };
}

// Progress for one character's win badges (earned thresholds + next target).
export function roleBadgeProgress(roleId: string, wins: number): BadgeProgress {
  return progressOver(
    BADGES.filter((b) => b.roleId === roleId),
    wins
  );
}

// Progress for the total-wins or total-games milestone badges.
export function milestoneProgress(
  kind: "games_won" | "games_played",
  value: number
): BadgeProgress {
  return progressOver(
    BADGES.filter((b) => b.cond.kind === kind),
    value
  );
}
