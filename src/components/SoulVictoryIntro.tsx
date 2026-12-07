"use client";

import { useEffect, useRef, useState } from "react";
import { motion, MotionConfig, type Variants } from "framer-motion";
import { heading } from "@/components/ui/royal";
import { setReady, resetRoomReady, endSoulVictoryIntro } from "@/lib/game";
import { recordGameResults } from "@/lib/stats";
import { GameOver } from "./GameOver";
import { CONTINUE_SECONDS, useMajorityAdvance } from "@/lib/useMajorityAdvance";
import { pacers } from "@/lib/bots";
import type { Player, Room } from "@/lib/types";

const loreContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.45, delayChildren: 1.1 } },
};
const loreLine: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 1, ease: [0.22, 1, 0.36, 1] } },
};

// Shown when an anomaly wins (winner = 'neutral') — the Wandering Soul or the
// Game Master — before the scoreboard. The room moves to game_over after 10 s, or at once when a
// majority has pressed Continue.
//
// Two ways to get here — the ESCAPE (migration 094: he named every active
// player's camp and slipped out while the castle was still full) and LAST ONE
// STANDING (migration 108: Vice and Virtue wiped each other out and he outlived
// them). They share the same lore; only the title differs. The escape always
// leaves at least one other active player behind, so "at most one player still
// active" identifies the second case without needing roles (which stay secret
// until the scoreboard).
export function SoulVictoryIntro({
  room,
  players,
  myPlayer,
}: {
  room: Room;
  players: Player[];
  myPlayer: Player | null;
}) {
  const isHost = myPlayer?.is_host ?? false;
  const [revealed, setRevealed] = useState(false);
  const [continued, setContinued] = useState(false);
  const resetRef = useRef(false);
  const recordRef = useRef(false);

  // Private lobby: record the results as this screen opens (idempotent), so a
  // player who continues straight away sees them (2026-11-22; server rooms do
  // it server-side, migration 151).
  useEffect(() => {
    if (!isHost || room.server_hosted || recordRef.current) return;
    recordRef.current = true;
    void recordGameResults(room.id, "neutral").catch((e) => console.error("Failed to record game results", e));
  }, [isHost, room.server_hosted, room.id]);

  useEffect(() => {
    const handle = setTimeout(() => setRevealed(true), 1000);
    return () => clearTimeout(handle);
  }, []);

  // Reached from a SQL resolve_* function that doesn't reset ready; the host
  // clears it once so majority-continue starts clean.
  useEffect(() => {
    if (!isHost || resetRef.current) return;
    resetRef.current = true;
    void resetRoomReady(room.id);
  }, [isHost, room.id]);

  // The Game Master's two wins are flagged on the room rather than inferred:
  // ENDURANCE (migration 118) — still playing when the round matching the
  // starting player count opens (156), which can happen with the castle still
  // full — and LAST STANDING (157) — both camps fell and he's still alive. The
  // Soul's two are told apart by "at most one player still active" (above).
  const endurance = room.anomaly_win === "gm_endurance";
  const gmLastStanding = room.anomaly_win === "gm_last_standing";
  const gameMaster = endurance || gmLastStanding;
  const lastStanding =
    !gameMaster && players.filter((p) => !p.dead && !p.in_prison).length <= 1;

  const { remainingSec } = useMajorityAdvance({
    room,
    players,
    myPlayer,
    advance: () => endSoulVictoryIntro(room.id),
    autoSeconds: CONTINUE_SECONDS,
    // Normally the active players gate. On a last-standing win there may be no
    // active player left at all (a warded Soul can win from a cell), which would
    // leave an empty electorate and a screen nobody can advance — so fall back
    // to the living, then to everyone.
    // Humans only within each tier (lib/bots.ts pacers).
    electorate: (ps) => {
      const active = ps.filter((p) => !p.dead && !p.in_prison && !p.in_hospital);
      if (active.length > 0) return pacers(active);
      const living = ps.filter((p) => !p.dead);
      return pacers(living.length > 0 ? living : ps);
    },
  });

  // Your own Continue (or one made before a refresh) → your results; the room
  // still moves to game_over on a majority, as before.
  if (continued || myPlayer?.ready) {
    return <GameOver room={room} players={players} myPlayer={myPlayer} />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#0a1014] px-6 py-12 text-cream">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(125,224,240,.16) 0%, transparent 60%)",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at center, transparent 40%, rgba(8,40,48,.7) 100%)",
          }}
          aria-hidden
        />

        <div className="relative w-full max-w-2xl text-center">
          <motion.h1
            initial={{ opacity: 0, scale: 0.82, y: 8 }}
            animate={revealed ? { opacity: 1, scale: 1, y: 0 } : {}}
            transition={{ type: "spring", stiffness: 70, damping: 18, delay: 0.1 }}
            className={`relative text-5xl leading-[0.95] tracking-tight sm:text-7xl ${heading}`}
            style={{
              backgroundImage: "linear-gradient(180deg,#eafdff 0%,#7de0f0 45%,#2f9fb8 78%,#0b5566 100%)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
              filter: "drop-shadow(0 4px 20px rgba(125,224,240,.5))",
            }}
          >
            {endurance ? (
              <>
                The Game
                <br />
                Never Ends
              </>
            ) : gmLastStanding ? (
              <>
                The Last
                <br />
                One Standing
              </>
            ) : lastStanding ? (
              <>
                The Soul
                <br />
                Walks Free
              </>
            ) : (
              <>
                The Soul
                <br />
                Escapes
              </>
            )}
          </motion.h1>

          <motion.div
            variants={loreContainer}
            initial="hidden"
            animate={revealed ? "show" : "hidden"}
            className="mx-auto mt-7 max-w-lg space-y-4 text-lg leading-relaxed text-cream/95 drop-shadow-md"
          >
            {gameMaster ? (
              <>
                <motion.p variants={loreLine}>
                  {endurance
                    ? "Round after round, the castle kept turning, and nobody could bring the game to an end."
                    : "Vice and Virtue tore each other apart, and only one player was left at the table."}
                </motion.p>
                <motion.p variants={loreLine}>
                  Neither Vice nor Virtue proved worthy of victory tonight.
                </motion.p>
                <motion.p variants={loreLine} className={`text-xl font-semibold text-cream ${heading}`}>
                  The Game Master claims the night &mdash; the game was his all along.
                </motion.p>
              </>
            ) : (
              <>
                <motion.p variants={loreLine}>
                  Their own laxity was their undoing, and the stranger among them went
                  unnoticed.
                </motion.p>
                <motion.p variants={loreLine}>
                  Neither Vice nor Virtue proved worthy of victory tonight.
                </motion.p>
                <motion.p variants={loreLine} className={`text-xl font-semibold text-cream ${heading}`}>
                  The Wandering Soul claims the night &mdash; and walks alone.
                </motion.p>
              </>
            )}
          </motion.div>

          <motion.div
            className="mx-auto mt-9 max-w-sm"
            initial={{ opacity: 0, y: 10 }}
            animate={revealed ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 2.6 }}
          >
            <button
              type="button"
              onClick={() => {
                setContinued(true);
                if (myPlayer) void setReady(myPlayer.id, true);
              }}
              className={`w-full rounded-xl bg-soul py-3 font-semibold text-[#06363f] shadow-[0_0_16px_rgba(125,224,240,.35)] transition-[opacity,box-shadow] hover:opacity-90 hover:shadow-[0_0_26px_rgba(125,224,240,.55)] ${heading}`}
            >
              See the results
            </button>
            {remainingSec !== null && (
              <p className={`mt-2 text-center text-xs font-semibold text-cream/80 ${heading}`}>
                Results in {remainingSec}s
              </p>
            )}
          </motion.div>
        </div>
      </main>
    </MotionConfig>
  );
}
