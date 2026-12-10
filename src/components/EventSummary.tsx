"use client";

import { motion, MotionConfig, type Variants } from "framer-motion";
import { IconLockOpen } from "@tabler/icons-react";
import { heading, fadeUp } from "@/components/ui/royal";
import { setReady, endEventSummary } from "@/lib/game";
import { CONTINUE_SECONDS, useMajorityAdvance } from "@/lib/useMajorityAdvance";
import { displayedName } from "@/lib/swaps";
import { RoleMovesMap } from "@/components/castle/RoleMovesMap";
import type { EventSummaryEntry, Player, Room } from "@/lib/types";

// Slower stagger than the shared container: each death/hospitalisation
// lands as its own beat while the player reads the toll.
const tollContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.35, delayChildren: 0.25 } },
};

const NO_EVENTS: EventSummaryEntry[] = [];

// Shown between role-action and the minigame. Surfaces the visible
// consequences of the previous role-action phase (deaths +
// hospitalizations only — protect / envy / torment are intentionally
// hidden). The castle map above the list (RoleMovesMap, 2026-12-10) shows
// who walked over to whom — whoever used an ability on someone — and those
// outcomes on the people themselves. The host clicks Continue when everyone
// has read the events; non-host players see a "waiting" line.
export function EventSummary({
  room,
  players,
  myPlayer,
}: {
  room: Room;
  players: Player[];
  myPlayer: Player | null;
}) {
  // Majority press Continue → 10s countdown → host advances to minigame.
  const { remainingSec, readyCount, total } = useMajorityAdvance({
    room,
    players,
    myPlayer,
    advance: () => endEventSummary(room.id),
    autoSeconds: CONTINUE_SECONDS,
  });
  const iAmActive =
    !!myPlayer && !myPlayer.dead && !myPlayer.in_prison && !myPlayer.in_hospital;

  if (!myPlayer) {
    return (
      <main className="castle-void-bg flex min-h-screen items-center justify-center px-6 text-center text-cream">
        This game is already in progress.
      </main>
    );
  }

  const events: EventSummaryEntry[] = room.last_events ?? NO_EVENTS;
  const playerById = new Map(players.map((p) => [p.id, p] as const));

  return (
    <MotionConfig reducedMotion="user">
    <main className="castle-void-bg min-h-screen px-5 py-20 text-cream">
      <motion.div
        className="mx-auto w-full max-w-6xl"
        initial="hidden"
        animate="show"
        variants={tollContainer}
      >
        <motion.div variants={fadeUp}>
          <h1 className={`text-center text-base uppercase tracking-[0.3em] text-gold ${heading}`}>
            Day {room.day} &mdash; what happened
          </h1>
          <p className="mt-1 text-center text-xs text-cream/60">
            Word travels through the castle.
          </p>
        </motion.div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <motion.section variants={fadeUp} className="min-w-0" aria-label="The castle">
          <RoleMovesMap room={room} players={players} myPlayerId={myPlayer.id} events={events} />
        </motion.section>

        <div className="mx-auto w-full max-w-sm lg:max-w-none">
        <ul className="flex flex-col gap-2">
          {events.length === 0 && (
            <motion.li
              variants={fadeUp}
              className="rounded-xl border border-gold/30 bg-black/25 px-4 py-3 text-center text-sm text-cream/70"
            >
              Nothing notable happened.
            </motion.li>
          )}

          {events.map((e, idx) => {
            const target = playerById.get(e.target_id);
            if (!target) return null;
            const isHospital = e.type === "hospitalized";
            // Both event types now show the player's real name + first
            // letter avatar in a NEUTRAL brown — no camp colour, no
            // role badge. Killed players' role + camp stay hidden
            // mid-game; only GameOver reveals roles publicly.
            const name = displayedName(target, room, players, myPlayer?.id);
            // Freed from prison by the Game Master (migration 155): a
            // turquoise plaque in the anomaly's colour. Names the freed
            // player, never the Game Master.
            if (e.type === "freed") {
              return (
                <motion.li
                  key={idx}
                  variants={fadeUp}
                  className="flex items-center gap-3 rounded-xl border-2 border-soul/50 px-3 py-3 text-cream shadow-[0_4px_12px_rgba(0,0,0,.35),0_0_12px_rgba(125,224,240,.2)]"
                  style={{
                    background:
                      "linear-gradient(165deg, rgba(11,114,133,.5) 0%, rgba(6,22,28,.92) 70%)",
                  }}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/40 text-soul ring-2 ring-soul/40"
                    aria-hidden
                  >
                    <IconLockOpen size={18} />
                  </span>
                  <span className="text-sm">
                    <span className={`font-semibold ${heading}`}>{name}</span>
                    <span className="mx-2 text-cream/40">|</span>
                    <span className="text-soul">was freed from prison by the Game Master</span>
                  </span>
                </motion.li>
              );
            }
            // Deaths read as a dark, hellish plaque; hospitalisations stay
            // neutral parchment.
            return isHospital ? (
              <motion.li
                key={idx}
                variants={fadeUp}
                className="flex items-center gap-3 rounded-xl border border-gold/50 px-3 py-3 text-home-bg shadow-[0_3px_10px_rgba(0,0,0,.3)]"
                style={{ background: "linear-gradient(170deg, #fff6d8 0%, #f3e2ae 100%)" }}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-home-bg text-sm font-semibold text-cream ring-2 ring-gold/40"
                  aria-hidden
                >
                  {name.charAt(0).toUpperCase()}
                </span>
                <span className="text-sm">
                  <span className="font-semibold">{name}</span>
                  <span className="mx-2 text-home-bg/40">|</span>
                  <span>was sent to the hospital</span>
                </span>
              </motion.li>
            ) : (
              <motion.li
                key={idx}
                variants={fadeUp}
                className="flex items-center gap-3 rounded-xl border-2 border-[#b3445c]/60 px-3 py-3 text-cream shadow-[0_4px_12px_rgba(0,0,0,.35),0_0_12px_rgba(128,0,32,.3)]"
                style={{
                  background:
                    "linear-gradient(165deg, rgba(128,0,32,.45) 0%, rgba(24,6,10,.92) 70%)",
                }}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/40 text-sm font-semibold text-red-100 ring-2 ring-red-400/40"
                  aria-hidden
                >
                  {name.charAt(0).toUpperCase()}
                </span>
                <span className="text-sm">
                  <span className={`font-semibold ${heading}`}>{name}</span>
                  <span className="mx-2 text-cream/40">|</span>
                  <span className="text-red-200">was killed</span>
                </span>
              </motion.li>
            );
          })}
        </ul>

        <motion.div variants={fadeUp} className="mt-8 flex flex-col items-center gap-2">
          {iAmActive ? (
            myPlayer.ready ? (
              <p className="rounded-full border border-gold/30 bg-black/25 px-4 py-2 text-sm text-cream/70">
                You&rsquo;re ready &mdash; waiting for the others ({readyCount}/
                {total})
              </p>
            ) : (
              <motion.button
                onClick={() => setReady(myPlayer.id, true)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 22 }}
                className={`w-full rounded-xl bg-gold py-3 font-semibold text-home-bg shadow-[0_0_16px_rgba(227,181,16,.35)] transition-shadow hover:shadow-[0_0_26px_rgba(227,181,16,.55)] ${heading}`}
              >
                Continue to minigame ({readyCount}/{total})
              </motion.button>
            )
          ) : (
            <p className="text-sm text-cream/70">
              Waiting for the others to continue&hellip;
            </p>
          )}
          {remainingSec !== null && (
            <p className={`text-xs font-semibold text-gold ${heading}`}>
              Continuing in {remainingSec}s
            </p>
          )}
        </motion.div>
        </div>
        </div>
      </motion.div>
    </main>
    </MotionConfig>
  );
}
