"use client";

import { useEffect, useRef, useState } from "react";
import { motion, MotionConfig, type Variants } from "framer-motion";
import { heading } from "@/components/ui/royal";
import { setReady, resetRoomReady, endDrawIntro } from "@/lib/game";
import { recordGameResults } from "@/lib/stats";
import { GameOver } from "./GameOver";
import { BannerArt } from "./CampBanner";
import { CONTINUE_SECONDS, useMajorityAdvance } from "@/lib/useMajorityAdvance";
import { pacers } from "@/lib/bots";
import type { Player, Room } from "@/lib/types";

const loreContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.45, delayChildren: 1.3 } },
};
const loreLine: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 1, ease: [0.22, 1, 0.36, 1] } },
};

// A draw (migration 157): a resolution left nobody of either camp free — the
// last Vice and the last Virtue bought kill potions on each other, killed each
// other in the role action, a Sacrifice took the last enemy with him — and no
// anomaly was alive to claim the game. Both camps lose.
//
// Same flow as the other end screens: results are recorded as it opens (by the
// host's phone in a private lobby, by the server tick in public / ranked rooms),
// your own Continue shows your results at once, and the room moves to the
// scoreboard after 10 s or on a majority. Everyone may be dead by now, so the
// electorate falls back from the active players to the living, then to all.
export function DrawIntro({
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
  const once = useRef({ reset: false, record: false });

  useEffect(() => {
    const handle = setTimeout(() => setRevealed(true), 700);
    return () => clearTimeout(handle);
  }, []);

  // Reached from a SQL resolver: the host clears ready once so the majority
  // starts clean.
  useEffect(() => {
    if (!isHost || once.current.reset) return;
    once.current.reset = true;
    void resetRoomReady(room.id);
  }, [isHost, room.id]);

  // Private lobby: record the results now (idempotent), so early continuers
  // see them.
  useEffect(() => {
    if (!isHost || room.server_hosted || once.current.record) return;
    once.current.record = true;
    void recordGameResults(room.id, "draw").catch((e) =>
      console.error("Failed to record game results", e)
    );
  }, [isHost, room.server_hosted, room.id]);

  const { remainingSec } = useMajorityAdvance({
    room,
    players,
    myPlayer,
    advance: () => endDrawIntro(room.id),
    autoSeconds: CONTINUE_SECONDS,
    electorate: (ps) => {
      const active = ps.filter((p) => !p.dead && !p.in_prison && !p.in_hospital);
      if (active.length > 0) return pacers(active);
      const living = ps.filter((p) => !p.dead);
      return pacers(living.length > 0 ? living : ps);
    },
  });

  if (continued || myPlayer?.ready) {
    return <GameOver room={room} players={players} myPlayer={myPlayer} />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#0f0c0b] px-6 py-12 text-cream">
        {/* The two camps' colours, dimmed, meeting in a dark seam. */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(128,0,32,.28) 0%, rgba(15,12,11,0) 48%, rgba(15,12,11,0) 52%, rgba(0,0,128,.28) 100%)",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,.75) 100%)" }}
          aria-hidden
        />

        <div className="relative w-full max-w-2xl text-center">
          {/* Both banners, greyed and lowered: nobody is left to carry them. */}
          <div className="mx-auto flex max-w-xs items-start justify-center gap-6 sm:max-w-sm sm:gap-10" aria-hidden>
            {(["vice", "virtue"] as const).map((camp, i) => (
              <motion.div
                key={camp}
                className="w-20 sm:w-28"
                initial={{ opacity: 0, y: -24, rotate: 0 }}
                animate={{ opacity: 0.75, y: 10, rotate: i === 0 ? -6 : 6 }}
                transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1], delay: 0.2 + i * 0.15 }}
                style={{ filter: "grayscale(.85) brightness(.6)" }}
              >
                <BannerArt camp={camp} />
              </motion.div>
            ))}
          </div>

          <motion.h1
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={revealed ? { opacity: 1, scale: 1, y: 0 } : {}}
            transition={{ type: "spring", stiffness: 70, damping: 18 }}
            className={`mt-8 text-5xl leading-[0.95] tracking-tight text-[#d8cfc4] sm:text-7xl ${heading}`}
            style={{ textShadow: "0 4px 24px rgba(0,0,0,.8)" }}
          >
            Nobody Wins
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={revealed ? { opacity: 1 } : {}}
            transition={{ duration: 0.8, delay: 0.5 }}
            className={`mt-3 text-sm uppercase tracking-[0.35em] text-gold ${heading}`}
          >
            A draw
          </motion.p>

          <motion.div
            variants={loreContainer}
            initial="hidden"
            animate={revealed ? "show" : "hidden"}
            className="mx-auto mt-7 max-w-lg space-y-4 text-lg leading-relaxed text-cream/90 drop-shadow-md"
          >
            <motion.p variants={loreLine}>
              The last Vice and the last Virtue fell in the same breath.
            </motion.p>
            <motion.p variants={loreLine}>
              No one is left to raise a banner over the castle.
            </motion.p>
            <motion.p variants={loreLine} className={`text-xl font-semibold text-cream ${heading}`}>
              Neither camp claims the night.
            </motion.p>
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
              className={`w-full rounded-xl border-2 border-cream/70 bg-cream/10 py-3 font-semibold text-cream transition-colors hover:bg-cream/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${heading}`}
            >
              See the results
            </button>
            {remainingSec !== null && (
              <p className={`mt-2 text-center text-xs font-semibold text-cream/75 ${heading}`}>
                Results in {remainingSec}s
              </p>
            )}
          </motion.div>
        </div>
      </main>
    </MotionConfig>
  );
}
