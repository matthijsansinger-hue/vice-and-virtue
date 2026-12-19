"use client";

import { useState } from "react";
import {
  BADGES,
  BADGES_BY_TIER,
  TIER_META,
  TIER_ORDER,
  badgeCategory,
  type BadgeDef,
  type BadgeTier,
} from "@/lib/badges";

// The badge "collection" grid: every EARNED badge (character, milestone or goal)
// plus the still-locked GOAL badge (Founder). So the per-tier counts reflect all
// your earned badges (a Verdant per-character win badge counts toward Verdant). Locked character/milestone
// badges stay hidden until earned. Tiers are collapsed (retracted) by
// default — tap a tier to expand it. Hover a badge (PC) for a bubble; tap
// (phone) for a popup.
export function BadgesShowcase({
  earned,
}: {
  earned: Set<string>;
}) {
  // Every earned badge counts, regardless of category.
  const totalEarned = BADGES.filter((b) => earned.has(b.id)).length;
  // Tap-selected badge (centered popup) and hover-previewed badge (bubble).
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  // Which tiers are expanded — collapsed (retracted) by default.
  const [expanded, setExpanded] = useState<Set<BadgeTier>>(new Set());
  const selected = selectedId
    ? BADGES.find((b) => b.id === selectedId) ?? null
    : null;

  function toggleTier(tier: BadgeTier) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(tier)) next.delete(tier);
      else next.add(tier);
      return next;
    });
  }

  // Visible badges for a tier: every earned badge (any category) + still-locked
  // goals (the chase set). Locked character/milestone badges stay hidden.
  // Earned first.
  function visibleInTier(tier: BadgeTier): BadgeDef[] {
    return BADGES_BY_TIER[tier]
      .filter((b) => earned.has(b.id) || badgeCategory(b) === "goal")
      .sort((a, b) => (earned.has(a.id) ? 0 : 1) - (earned.has(b.id) ? 0 : 1));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gold">Badges</h2>
          <span className="text-sm text-cream/60">{totalEarned} earned</span>
        </div>
      </div>

      {TIER_ORDER.map((tier) => {
        const meta = TIER_META[tier];
        const badges = visibleInTier(tier);
        const isOpen = expanded.has(tier);
        const earnedCount = badges.filter((b) => earned.has(b.id)).length;
        return (
          <div key={tier} className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => toggleTier(tier)}
              className="flex items-center gap-2 text-left"
              aria-expanded={isOpen}
            >
              <span
                className="rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest"
                style={{
                  background: meta.gradient,
                  color: meta.text,
                  boxShadow: meta.glow,
                }}
              >
                {meta.label}
              </span>
              <span className="text-xs text-cream/50">{earnedCount} earned</span>
              <svg
                viewBox="0 0 24 24"
                className={
                  "ml-auto h-4 w-4 shrink-0 text-cream/50 transition-transform " +
                  (isOpen ? "rotate-90" : "")
                }
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
            {isOpen &&
              (badges.length > 0 ? (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {badges.map((b) => (
                    <BadgeMedallion
                      key={b.id}
                      badge={b}
                      earned={earned.has(b.id)}
                      showBubble={hoverId === b.id && selectedId === null}
                      onClick={() => {
                        setHoverId(null);
                        setSelectedId((prev) => (prev === b.id ? null : b.id));
                      }}
                      onMouseEnter={() => setHoverId(b.id)}
                      onMouseLeave={() =>
                        setHoverId((prev) => (prev === b.id ? null : prev))
                      }
                    />
                  ))}
                </div>
              ) : (
                <p className="text-xs text-cream/50">
                  Nothing here yet. Play and win games to earn badges in this tier.
                </p>
              ))}
          </div>
        );
      })}

      {/* Centered popup — opened by tapping a badge (mainly for phones). */}
      {selected && (
        <BadgeDetailPopup
          badge={selected}
          earned={earned.has(selected.id)}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}

// Badge art (Matthijs, 2026-12-19), square, see-through: role badges are a
// frame per tier (public/badge-frames/<tier>.webp) over the role's head, the
// others whole drawings (public/badges/<art>.webp). Bump ART_V when they change.
//
// Every picture is cut so that all badges LOOK the same size: their shapes
// cover about the same area, with a little extra for the ones whose round body is
// small (a bare stone ring would otherwise dwarf one with wings and a halo). Wings and
// tips need more room than the medallion, so the picture is BLEED wider on every
// side; keep that much space between two badges.
const ART_V = 4;
const BLEED = "-8.333%";

// Where each frame's opening is, in % of the picture: centre + diameter of a
// circle that reaches just under the frame's inner outline on every side. The
// head fills that circle BEHIND the frame, so scrolls, fangs and gems lie over
// its edge and Noble's scalloped opening is filled too.
const FRAME_WINDOW: Record<BadgeTier, { cy: number; d: number }> = {
  divine: { cy: 53.2, d: 49.1 },
  noble: { cy: 50.6, d: 60.4 },
  primal: { cy: 45.4, d: 54.9 },
  verdant: { cy: 49.3, d: 60.6 },
  earthen: { cy: 50, d: 53.1 },
};

// The medallion: the badge's own drawing (wins, games played, Founder: frame
// and all), or the tier's frame with the role's head showing through its opening.
export function Medallion({
  badge,
  earned,
  sizeClass,
  showLock = false,
}: {
  badge: BadgeDef;
  earned: boolean;
  sizeClass: string;
  showLock?: boolean;
}) {
  const win = FRAME_WINDOW[badge.tier];
  const windowStyle = {
    left: "50%",
    top: `${win.cy}%`,
    width: `${win.d}%`,
    height: `${win.d}%`,
    transform: "translate(-50%,-50%)",
    borderRadius: "50%",
  } as const;

  return (
    <div
      className={
        "relative shrink-0 " +
        sizeClass +
        (earned ? "" : " opacity-45 grayscale")
      }
    >
      <div className="pointer-events-none absolute" style={{ inset: BLEED }}>
        {badge.roleId && (
          <div className="absolute overflow-hidden bg-[#3d2c22]" style={windowStyle}>
            {/* The role's hand-drawn head on its camp-coloured disc. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/role-icons/${badge.roleId}.png`}
              alt=""
              className="h-full w-full object-contain"
              // A role whose head isn't drawn yet keeps the plain disc.
              onError={(e) => {
                e.currentTarget.style.visibility = "hidden";
              }}
            />
          </div>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/${badge.art ? `badges/${badge.art}` : `badge-frames/${badge.tier}`}.webp?v=${ART_V}`}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full"
          style={
            earned ? { filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.45))" } : undefined
          }
        />
        {showLock && !earned && (
          <span
            className="absolute flex items-center justify-center bg-black/70 text-cream"
            style={windowStyle}
          >
            <LockIcon />
          </span>
        )}
      </div>
    </div>
  );
}

// Small hover tooltip shown above a badge on PC — name, earned/locked,
// and the description (i.e. how/why the badge was earned).
function BadgeHoverBubble({
  badge,
  earned,
}: {
  badge: BadgeDef;
  earned: boolean;
}) {
  return (
    <div className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-44 -translate-x-1/2 rounded-lg border border-gold/50 bg-home-bg px-3 py-2 text-left shadow-xl">
      <p className="text-xs font-semibold text-cream">
        {badge.name}
        <span
          className={
            "ml-1.5 rounded px-1 py-0.5 text-[9px] font-bold uppercase " +
            (earned ? "bg-gold/20 text-gold" : "bg-cream/10 text-cream/50")
          }
        >
          {earned ? "Earned" : "Locked"}
        </span>
      </p>
      <p className="mt-0.5 text-[11px] leading-snug text-cream/75">
        {badge.description}
      </p>
      {/* little arrow pointing down at the badge */}
      <span className="absolute left-1/2 top-full h-0 w-0 -translate-x-1/2 border-x-4 border-t-4 border-x-transparent border-t-home-bg" />
    </div>
  );
}

// Centered detail popup for one badge (opened by tapping). Shows the
// medallion, name, earned/locked state, and the description.
function BadgeDetailPopup({
  badge,
  earned,
  onClose,
}: {
  badge: BadgeDef;
  earned: boolean;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xs rounded-2xl border-2 border-gold bg-home-bg p-6 text-center text-cream shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Medallion badge={badge} earned={earned} sizeClass="mx-auto h-28 w-28" />
        <h3 className="mt-3 text-lg font-semibold">{badge.name}</h3>
        <span
          className={
            "mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide " +
            (earned ? "bg-gold/20 text-gold" : "bg-cream/10 text-cream/50")
          }
        >
          {earned ? "Earned" : "Locked"}
        </span>
        <p className="mt-3 text-sm leading-relaxed text-cream/80">
          {badge.description}
        </p>
        <button
          onClick={onClose}
          className="mt-5 w-full rounded-lg bg-gold py-2 font-semibold text-home-bg transition-opacity hover:opacity-90"
        >
          Close
        </button>
      </div>
    </div>
  );
}

// A self-contained interactive badge: medallion + name, with a hover
// tooltip (PC) and a tap-to-open detail popup (phone + PC). Used on the
// game-over screen so players can see why each newly earned badge was
// earned. Defaults to the earned state (badges shown there are earned).
export function BadgeTile({
  badge,
  earned = true,
}: {
  badge: BadgeDef;
  earned?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  return (
    <div className="relative flex w-20 flex-col items-center gap-1 text-center">
      {hover && !open && <BadgeHoverBubble badge={badge} earned={earned} />}
      <button
        type="button"
        onClick={() => {
          setHover(false);
          setOpen(true);
        }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        className="flex flex-col items-center gap-1"
      >
        <Medallion badge={badge} earned={earned} sizeClass="h-20 w-20" />
        <span className="text-[11px] leading-tight text-cream/85">
          {badge.name}
        </span>
      </button>
      {open && (
        <BadgeDetailPopup
          badge={badge}
          earned={earned}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

function BadgeMedallion({
  badge,
  earned,
  showBubble,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: {
  badge: BadgeDef;
  earned: boolean;
  showBubble: boolean;
  onClick: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="relative flex flex-col items-center gap-1.5 text-center"
    >
      {/* Hover bubble (PC) — a little text balloon above the badge. */}
      {showBubble && (
        <BadgeHoverBubble
          badge={badge}
          earned={earned}
        />
      )}
      <Medallion badge={badge} earned={earned} sizeClass="h-20 w-20" showLock />
      <span className="text-[11px] leading-tight text-cream/85">
        {badge.name}
      </span>
    </button>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-1/2 w-1/2" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </svg>
  );
}
