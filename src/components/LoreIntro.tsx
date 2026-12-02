"use client";

import { useEffect, useRef } from "react";
import { heading } from "@/components/ui/royal";
import { endLoreIntro, setReady } from "@/lib/game";
import { tickRoom } from "@/lib/bots";
import type { Player, Room } from "@/lib/types";

// The `lore_intro` phase = entering the castle (2026-12-02). No lore card, no
// video: "Entering the castle" over the castle in the void, the text fades, the
// view dives into the dark heart of the castle, the screen holds black for about
// a second and the game starts — ~4 s in all. The first game screen then fades
// in from black (PhaseIntro.tsx).
//
// Each phone plays the scene from the moment it arrives. Moving the room on:
//   - Private lobbies: the host's client calls endLoreIntro at ADVANCE_AT.
//   - Server rooms (no host): every phone marks itself ready on arrival and
//     ticks the server, whose rule (vv_tick_room) is "majority ready → 3.5 s
//     → +0.5 s → next phase"; from ADVANCE_AT every phone ticks again until the
//     phase moves, so it lands at ~4 s instead of waiting for the 2 s cron or
//     the 4 s presence ping. The server's 15 s fallback still covers anyone who
//     never loads. No migration needed.

// The dark heart of the castle, as a fraction of the drawing (2000×1390):
// the black mass under the towers, above the island.
const DARK_X = 0.48;
const DARK_Y = 0.6;

// The scene itself (text 0–1.6 s, dive 1.4–3.0 s, black from 3.0 s) is CSS:
// .lore-text / .lore-dive / .lore-black in globals.css.
const ADVANCE_AT = 3600; // the room moves on (lands on screens at ~4 s)
const RETICK_MS = 600;
const RETICKS = 6;

export function LoreIntro({
  room,
  myPlayer,
}: {
  room: Room;
  players: Player[];
  myPlayer: Player | null;
}) {
  // Moving the room on. Read the latest props from a ref so re-renders during
  // the phase don't restart the timers.
  const latest = useRef({ room, myPlayer });
  useEffect(() => {
    latest.current = { room, myPlayer };
  }, [room, myPlayer]);

  useEffect(() => {
    const { room: r, myPlayer: me } = latest.current;
    if (!me) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let stopped = false;

    if (r.server_hosted) {
      // Count me in at once and nudge the server so its 3.5 s starts now.
      (async () => {
        if (!me.dead) await setReady(me.id, true).catch(() => {});
        if (!stopped) await tickRoom(r.id, me.id).catch(() => false);
      })();
      // From ADVANCE_AT, tick until the phase moves on (this unmounts us).
      let n = 0;
      const retick = () => {
        if (stopped || n++ >= RETICKS) return;
        tickRoom(r.id, me.id).catch(() => false);
        timers.push(setTimeout(retick, RETICK_MS));
      };
      timers.push(setTimeout(retick, ADVANCE_AT));
    } else if (me.is_host) {
      const advance = () => {
        if (stopped) return;
        const cur = latest.current.room;
        endLoreIntro(cur.id, cur.role_assign_mode).catch(() => {
          timers.push(setTimeout(advance, 1500));
        });
      };
      timers.push(setTimeout(advance, ADVANCE_AT));
    }
    return () => {
      stopped = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  return (
    <main className="fixed inset-0 z-[60] overflow-hidden bg-[#131222] text-cream" aria-label="Entering the castle">
      {/* The castle, lined up with the castle-void-bg screens around it. */}
      <div
        className="castle-zoom lore-dive"
        style={{ transformOrigin: `${DARK_X * 100}% ${DARK_Y * 100}%` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/castle-void-bg.webp?v=1" alt="" draggable={false} />
      </div>
      {/* Same night wash as the background class. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[rgba(10,9,22,0.28)]" />

      <p
        className={`lore-text absolute inset-x-0 top-1/2 -translate-y-1/2 px-6 text-center text-3xl font-semibold sm:text-4xl ${heading}`}
        style={{ textShadow: "0 2px 18px rgba(0,0,0,.85), 0 0 24px rgba(227,181,16,.25)" }}
      >
        Entering the castle
      </p>

      {/* The dive ends in black, which holds until the game starts. */}
      <div aria-hidden className="lore-black pointer-events-none absolute inset-0 bg-black" />
    </main>
  );
}
