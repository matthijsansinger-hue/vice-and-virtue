"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { motion, MotionConfig, AnimatePresence } from "framer-motion";
import { heading, staggerContainer, fadeUp, CornerFrame, SoulEnergyText } from "@/components/ui/royal";
import { setReady, endRoleOverview } from "@/lib/game";
import { useMajorityAdvance } from "@/lib/useMajorityAdvance";
import { ROLES, type RoleDef, ROLE_CLASSES, CLASS_PAIRS, isShownInCast } from "@/lib/roles";
import { RoleIcon } from "./RoleIcon";
import { BannerArt, CampBanner } from "./CampBanner";
import type { Player, Room } from "@/lib/types";
import { RoleDisclaimer } from "./RoleDisclaimer";

// Classes in canonical order, for sorting rosters. Fillers/anomalies sort last.
const CLASS_RANK: Record<string, number> = Object.fromEntries(
  CLASS_PAIRS.flatMap(([v, t], i) => [
    [v, i],
    [t, i],
  ])
);

// The role_overview phase: after role selection resolves (or, later, after a
// random deal), everyone sees the full cast of THIS game — every role in play,
// sorted Vice | Virtue — before the lore intro. Majority-continue advances.
//
// Two layouts (2026-12-10, Matthijs: "remove the tutorial for both pc and
// phone. On phone keep the layout as is with the banner on left and right. For
// pc use the whole screen and split it horizontally into two halfs"):
// - phones and tablets (below lg): the two camp banners side by side, each
//   role a row; tap one for its full card.
// - PC (lg+): exactly one screen, no scrolling — the Vices across the top
//   half and the Virtues across the bottom, each role as its full card art
//   with its name, class, cost and description under it (CastRow / CastCard).
//   The description shows in full when it fits under the card, else the
//   one-line ability; either way a click opens the full card.
export function RoleOverview({
  room,
  players,
  myPlayer,
}: {
  room: Room;
  players: Player[];
  myPlayer: Player | null;
}) {
  const pool = (room.role_pool ?? [])
    .filter(isShownInCast) // never the Worshipper / Seeker (bonus roles)
    .map((id) => ROLES[id])
    .filter((r): r is RoleDef => !!r)
    .sort(
      (a, b) =>
        (a.roleClass ? CLASS_RANK[a.roleClass] : 9) -
        (b.roleClass ? CLASS_RANK[b.roleClass] : 9)
    );
  const vices = pool.filter((r) => r.camp === "vice");
  const virtues = pool.filter((r) => r.camp === "virtue");
  const soul = pool.find((r) => r.camp === "neutral"); // the Wandering Soul, if present

  const { remainingSec, readyCount, total } = useMajorityAdvance({
    room,
    players,
    myPlayer,
    advance: () => endRoleOverview(room.id),
    // The cast gets longer to read: 30 s (server rooms: migration 153).
    autoSeconds: 30,
  });

  // Tapping any role in the cast opens its full information card.
  const [openRole, setOpenRole] = useState<RoleDef | null>(null);

  // The neutral anomaly, when present (odd player counts).
  const soulButton = soul && (
    <button
      type="button"
      onClick={() => setOpenRole(soul)}
      className="flex shrink-0 items-center gap-3 rounded-xl border-2 border-soul/50 bg-[#0d1c20]/80 px-4 py-2.5 text-left transition-colors hover:bg-[#0d1c20] focus:outline-none focus-visible:ring-2 focus-visible:ring-soul/60"
      style={{ boxShadow: "0 6px 18px rgba(0,0,0,.35), 0 0 14px rgba(125,224,240,.3)" }}
    >
      <RoleIcon roleId={soul.id} camp="neutral" className="h-10 w-10 shrink-0" />
      <div className="min-w-0">
        <p className={`text-[11px] font-semibold uppercase tracking-widest text-soul ${heading}`}>
          Anomaly
        </p>
        <p className="text-sm font-semibold text-cream">{soul.name}</p>
      </div>
    </button>
  );

  // Majority-continue.
  const continueBlock = (
    <>
          {myPlayer?.ready ? (
            <p className="rounded-full border border-gold/30 bg-black/25 px-4 py-2 text-sm text-cream/70">
              You&rsquo;re ready &mdash; waiting for the others ({readyCount}/
              {total})
            </p>
          ) : (
            <motion.button
              onClick={() => myPlayer && setReady(myPlayer.id, true)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 22 }}
              className={`w-full rounded-xl bg-gold py-3 font-semibold text-home-bg shadow-[0_0_16px_rgba(227,181,16,.35)] transition-shadow hover:shadow-[0_0_26px_rgba(227,181,16,.55)] ${heading}`}
            >
              Continue ({readyCount}/{total})
            </motion.button>
          )}
          {remainingSec !== null && (
            <p className={`text-xs font-semibold text-gold ${heading}`}>
              The game starts in {remainingSec}s
            </p>
          )}
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
    <main className="castle-void-bg flex min-h-screen flex-col items-center px-4 pb-12 pt-10 text-cream lg:h-dvh lg:min-h-0 lg:overflow-hidden lg:p-0">
      {/* Phones and tablets: the two camp banners side by side. */}
      <motion.div
        className="w-full max-w-3xl lg:hidden"
        initial="hidden"
        animate="show"
        variants={staggerContainer}
      >
        <motion.div variants={fadeUp} className="text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-cream/60">
            The cast is set
          </p>
          <h1 className={`mt-1 text-3xl font-bold tracking-wide text-gold ${heading}`}>
            The roles in this game
          </h1>
          <p className="mt-1 text-sm text-cream/70">
            These roles walk the castle. Tap a role to study it.
          </p>
        </motion.div>

        <div className="mx-auto mt-6 grid max-w-[40rem] grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-5">
          <CampColumn title="Vices" camp="vice" roles={vices} onSelect={setOpenRole} />
          <CampColumn title="Virtues" camp="virtue" roles={virtues} onSelect={setOpenRole} />
        </div>

        {soulButton && (
          <motion.div variants={fadeUp} className="mt-4 flex justify-center">
            {soulButton}
          </motion.div>
        )}

        <motion.div
          variants={fadeUp}
          className="mx-auto mt-8 flex max-w-sm flex-col items-center gap-2"
        >
          {continueBlock}
        </motion.div>
      </motion.div>

      {/* PC: the whole screen, split into two halves — the Vices' full cards
          across the top, the Virtues' across the bottom, each with what the
          role does under it. */}
      <motion.div
        className="hidden h-full w-full flex-col gap-3 px-6 py-4 lg:flex"
        initial="hidden"
        animate="show"
        variants={staggerContainer}
      >
        <motion.header variants={fadeUp} className="flex shrink-0 items-center justify-between gap-6">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.3em] text-cream/60">
              The cast is set
            </p>
            <h1 className={`text-2xl font-bold tracking-wide text-gold ${heading}`}>
              The roles in this game
            </h1>
            <p className="text-sm text-cream/70">
              These roles walk the castle. Click a card to read it in full.
            </p>
          </div>
          {soulButton}
          <div className="flex w-72 shrink-0 flex-col items-center gap-1.5">
            {continueBlock}
          </div>
        </motion.header>
        <CastRow title="Vices" camp="vice" roles={vices} onSelect={setOpenRole} />
        <CastRow title="Virtues" camp="virtue" roles={virtues} onSelect={setOpenRole} />
      </motion.div>

      {/* Tapped-role information card. */}
      <AnimatePresence>
        {openRole && (
          <RoleInfoModal role={openRole} onClose={() => setOpenRole(null)} />
        )}
      </AnimatePresence>
    </main>
    </MotionConfig>
  );
}

// Full role-information card, opened by tapping a role in the cast. Mirrors
// the parchment role-detail modal from the TopBar (camp badge, tier, ability
// description) but for any role on the board, not just your own.
function RoleInfoModal({
  role,
  onClose,
}: {
  role: RoleDef;
  onClose: () => void;
}) {
  const isVice = role.camp === "vice";
  const isNeutral = role.camp === "neutral";
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ type: "spring", stiffness: 280, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border-2 border-gold p-6 text-home-bg shadow-2xl"
        style={{ background: "linear-gradient(170deg, #fff6d8 0%, #f3e2ae 100%)" }}
      >
        <CornerFrame colorClass="border-home-bg/25" />
        <div className="relative flex flex-col items-center">
          <RoleIcon roleId={role.id} camp={role.camp} className="h-16 w-16" />
          <h1 className={`mt-2 text-center text-3xl font-bold ${heading}`}>
            {role.name}
          </h1>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={
                `rounded-lg px-3 py-1 text-xs font-semibold uppercase tracking-wide ${heading} ` +
                (isNeutral
                  ? "bg-soul text-[#06363f] shadow-[0_0_10px_rgba(125,224,240,.5)]"
                  : isVice
                    ? "bg-consultation-bg text-cream shadow-[0_0_10px_rgba(128,0,32,.5)]"
                    : "bg-consultation-fg text-cream shadow-[0_0_10px_rgba(0,0,128,.5)]")
              }
            >
              {isNeutral ? "Anomaly" : isVice ? "Vice" : "Virtue"}
            </span>
            {!isNeutral && (
              <span className={`rounded-lg border border-home-bg/25 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-home-bg/70 ${heading}`}>
                {role.roleClass ? ROLE_CLASSES[role.roleClass].label : "Filler"}
              </span>
            )}
            <span className={`rounded-lg border border-home-bg/25 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-home-bg/70 ${heading}`}>
              <SoulEnergyText onLight>{role.cost}</SoulEnergyText>
            </span>
          </div>
        </div>

        <p className="relative mt-4 text-center text-sm leading-relaxed">
          <SoulEnergyText onLight>{role.description}</SoulEnergyText>
        </p>
        <RoleDisclaimer role={role} onLight className="relative mt-2 text-center" />

        <button
          onClick={onClose}
          className={`relative mt-6 w-full rounded-xl bg-gold py-2 font-semibold text-home-bg shadow-[0_0_14px_rgba(227,181,16,.3)] transition-[opacity,box-shadow] hover:opacity-90 hover:shadow-[0_0_22px_rgba(227,181,16,.5)] ${heading}`}
        >
          Close
        </button>
      </motion.div>
    </motion.div>
  );
}

function CampColumn({
  title,
  camp,
  roles,
  onSelect,
}: {
  title: string;
  camp: "vice" | "virtue";
  roles: RoleDef[];
  onSelect: (r: RoleDef) => void;
}) {
  const vice = camp === "vice";
  return (
    // The camp's name sits above its banner, on the wood.
    <motion.section variants={fadeUp} className="grid min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr]">
      <h2
        className={`mb-1.5 text-center text-sm font-semibold uppercase tracking-widest [text-shadow:0_2px_4px_rgba(0,0,0,.7)] sm:text-base ${heading}`}
        style={{ color: vice ? "#ffa06e" : "#a9d2ec" }}
      >
        {title}
      </h2>
      <CampBanner camp={camp}>
        {/* The cast cascades in row by row. */}
        <motion.ul variants={staggerContainer} className="flex flex-col gap-1.5">
          {roles.map((r) => (
            <motion.li variants={fadeUp} key={r.id}>
              <button
                type="button"
                onClick={() => onSelect(r)}
                className="flex w-full items-center gap-2 rounded-lg bg-black/45 px-1.5 py-1.5 text-left transition-colors hover:bg-black/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 sm:gap-2.5 sm:px-2.5 sm:py-2"
              >
                <RoleIcon roleId={r.id} camp={r.camp} className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold sm:text-sm">{r.name}</span>
                  <span className="block truncate text-[9px] font-semibold uppercase tracking-wide text-gold sm:text-[10px]">
                    {r.roleClass ? ROLE_CLASSES[r.roleClass].label : "Filler"}
                  </span>
                </div>
                <span aria-hidden className="hidden shrink-0 pr-0.5 text-lg leading-none text-gold/60 sm:block">
                  ›
                </span>
              </button>
            </motion.li>
          ))}
          {roles.length === 0 && (
            <li className="py-2 text-center text-xs italic text-cream/80">
              No roles on this side.
            </li>
          )}
        </motion.ul>
      </CampBanner>
    </motion.section>
  );
}

// PC: one camp's half of the screen — its banner as a flag on the left (the
// camp's name above it, the drawing filling the half's height), then its
// roles side by side as full cards.
function CastRow({
  title,
  camp,
  roles,
  onSelect,
}: {
  title: string;
  camp: "vice" | "virtue";
  roles: RoleDef[];
  onSelect: (r: RoleDef) => void;
}) {
  const vice = camp === "vice";
  return (
    <motion.section
      variants={fadeUp}
      aria-label={title}
      // A size container: the flag's width follows the half's height (cqh).
      className="flex min-h-0 flex-1 gap-4 rounded-2xl border p-3 backdrop-blur-sm [container-type:size]"
      style={{
        background: vice
          ? "linear-gradient(100deg, rgba(96,34,12,.74), rgba(38,14,10,.62))"
          : "linear-gradient(100deg, rgba(14,46,70,.74), rgba(8,20,34,.62))",
        borderColor: vice ? "rgba(255,160,110,.35)" : "rgba(169,210,236,.35)",
        boxShadow: "0 10px 28px rgba(0,0,0,.4)",
      }}
    >
      <div
        className="flex shrink-0 flex-col items-center"
        style={{ width: `calc((100cqh - 1.75rem) * ${vice ? 444 / 1098 : 418 / 1094})` }}
      >
        <h2
          className={`flex h-7 items-center text-sm font-semibold uppercase tracking-widest [text-shadow:0_2px_4px_rgba(0,0,0,.7)] ${heading}`}
          style={{ color: vice ? "#ffa06e" : "#a9d2ec" }}
        >
          {title}
        </h2>
        <BannerArt camp={camp} />
      </div>
      <motion.ul
        variants={staggerContainer}
        className="flex min-h-0 min-w-0 flex-1 items-stretch justify-center gap-3"
      >
        {roles.map((r) => (
          <motion.li
            variants={fadeUp}
            key={r.id}
            className="flex min-h-0 min-w-0 flex-1"
            // At most square, so the art isn't cropped to a strip when a camp
            // has few roles.
            style={{ maxWidth: "min(22rem, calc(100cqh - 1.5rem))" }}
          >
            <CastCard role={r} onSelect={() => onSelect(r)} />
          </motion.li>
        ))}
        {roles.length === 0 && (
          <li className="self-center text-sm italic text-cream/70">No roles on this side.</li>
        )}
      </motion.ul>
    </motion.section>
  );
}

// PC: one role as its card — the art fills the whole tile, and its name,
// class, cost and short ability line sit on a dark panel over the lower part,
// like the Roles tab's card popup. Click for the full card (RoleInfoModal).
function CastCard({ role, onSelect }: { role: RoleDef; onSelect: () => void }) {
  const vice = role.camp === "vice";
  // Where the text may go: the lower 64% of the tile. The panel grows up from
  // the bottom only as far as its text needs, so the character's head always
  // shows.
  const region = useRef<HTMLDivElement>(null);
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative h-full w-full overflow-hidden rounded-xl border-2 bg-black/40 text-left shadow-[0_6px_16px_rgba(0,0,0,.45)] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_0_0_2px_rgba(227,181,16,.8),0_10px_22px_rgba(0,0,0,.5)] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{ borderColor: vice ? "#9b2741" : "#3a49b8" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/cards/${role.id}.png`}
        alt=""
        // Fills the tile; anchored at the top so a tile wider than the card
        // loses the feet (under the text anyway), never the head.
        className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
        onError={(e) => {
          e.currentTarget.style.visibility = "hidden";
        }}
      />
      <div ref={region} className="absolute inset-x-0 bottom-0 top-[36%] flex flex-col justify-end">
        <div
          className="shrink-0 px-3 pb-2.5 pt-6 [text-shadow:0_1px_2px_rgba(0,0,0,.75)]"
          style={{
            // The Roles tab popup's panel: dark at the bottom, fading out at the top.
            background:
              "linear-gradient(to top, rgba(18,12,6,.86) 0%, rgba(18,12,6,.7) calc(100% - 24px), rgba(18,12,6,0) 100%)",
          }}
        >
          <span className={`block text-[length:clamp(15px,4.4cqh,18px)] font-semibold leading-tight text-cream ${heading}`}>
            {role.name}
          </span>
          <div className="mt-0.5 flex items-baseline justify-between gap-2">
            <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-gold">
              {role.roleClass ? ROLE_CLASSES[role.roleClass].label : "Filler"}
            </span>
            <span className="shrink-0 text-[11px] text-cream/85">
              <SoulEnergyText>{role.cost}</SoulEnergyText>
            </span>
          </div>
          <AbilityText text={role.ability} region={region} />
        </div>
      </div>
    </button>
  );
}

// A card's text: only the role's short ability line — the same text as the hub
// Roles tab's card popup — so it reads at a glance; the full card is a click
// away. Only on the smallest PC windows can even this run out of room; then it
// fades out at the bottom. An invisible copy is measured against the room the
// card's text area leaves under the heading.
function AbilityText({ text, region }: { text: string; region: RefObject<HTMLDivElement | null> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLParagraphElement>(null);
  const [fit, setFit] = useState<{ clip: boolean; room: number }>({ clip: false, room: 0 });
  useEffect(() => {
    const r = region.current;
    const w = wrap.current;
    const p = probe.current;
    const panel = w?.parentElement;
    if (!r || !w || !p || !panel) return;
    const ro = new ResizeObserver(() => {
      // The panel's padding + heading don't change with the text's height.
      const room = r.clientHeight - (panel.offsetHeight - w.offsetHeight);
      const clip = p.offsetHeight > room + 1;
      setFit((prev) => (prev.clip === clip && Math.abs(prev.room - room) < 1 ? prev : { clip, room }));
    });
    ro.observe(r);
    ro.observe(p);
    ro.observe(panel);
    return () => ro.disconnect();
  }, [region]);
  // Grows with the half's height (the section is a size container): 13.5 px
  // on a laptop, up to 16 px on a big monitor.
  const type = "text-[length:clamp(13.5px,4cqh,16px)] leading-snug";
  return (
    <div
      ref={wrap}
      className="relative mt-1.5 overflow-hidden"
      style={fit.clip ? { maxHeight: Math.max(0, fit.room) } : undefined}
    >
      <p ref={probe} aria-hidden className={`invisible absolute inset-x-0 top-0 ${type}`}>
        <SoulEnergyText>{text}</SoulEnergyText>
      </p>
      <p
        className={`${type} text-cream/95 ${fit.clip ? "[mask-image:linear-gradient(to_bottom,black_calc(100%-1.4rem),transparent)]" : ""}`}
        style={fit.clip ? { height: Math.max(0, fit.room) } : undefined}
      >
        <SoulEnergyText>{text}</SoulEnergyText>
      </p>
    </div>
  );
}
