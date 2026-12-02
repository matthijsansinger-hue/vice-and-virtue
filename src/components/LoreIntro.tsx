"use client";

import { useEffect, useRef, useState } from "react";
import { heading } from "@/components/ui/royal";
import { beginLoreEntry, endLoreIntro, setReady } from "@/lib/game";
import type { Player, Room } from "@/lib/types";

// The `lore_intro` phase = entering the castle. Since 2026-12-02 there's no lore
// card and no abyss-flight video: everyone just sees the castle in the void
// with a short line, and it moves on by itself after a few seconds (the next
// screens — role reveal / role action — sit on the same castle).
//
// How it moves on without anyone pressing anything:
//   - Private lobbies: the host's client starts the entry timer on arrival
//     (beginLoreEntry → phase_ends_at = now + LORE_ENTRY_SECONDS) and advances
//     when it runs out.
//   - Server rooms (no host): every client marks itself ready on arrival; the
//     server tick (vv_tick_room) sees the majority, starts the same 3.5 s entry
//     and advances. Its 15 s fallback still covers anyone who never loads.

export function LoreIntro({
  room,
  myPlayer,
}: {
  room: Room;
  players: Player[];
  myPlayer: Player | null;
}) {
  const isHost = myPlayer?.is_host ?? false;
  const serverHosted = room.server_hosted;
  const endsAtMs = room.phase_ends_at ? new Date(room.phase_ends_at).getTime() : null;
  const entering = endsAtMs !== null;

  // Fade the line in on mount.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 60);
    return () => clearTimeout(t);
  }, []);

  // Start the entry: the host (private lobbies) or my own ready (server rooms).
  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current || !myPlayer) return;
    if (serverHosted) {
      if (myPlayer.ready || myPlayer.dead) return;
      startedRef.current = true;
      setReady(myPlayer.id, true).catch(() => {
        startedRef.current = false;
      });
    } else if (isHost && !entering) {
      startedRef.current = true;
      beginLoreEntry(room.id).catch(() => {
        startedRef.current = false;
      });
    }
  }, [serverHosted, isHost, entering, myPlayer, room.id]);

  // Host (private lobbies) advances once the entry timer has run out.
  const advancedRef = useRef(false);
  useEffect(() => {
    if (serverHosted || !isHost || !endsAtMs) return;
    const delay = Math.max(0, endsAtMs - Date.now()) + 300;
    const handle = setTimeout(() => {
      if (advancedRef.current) return;
      advancedRef.current = true;
      endLoreIntro(room.id, room.role_assign_mode).catch(() => {
        advancedRef.current = false;
      });
    }, delay);
    return () => clearTimeout(handle);
  }, [serverHosted, isHost, endsAtMs, room.id, room.role_assign_mode]);

  return (
    <main className="castle-void-bg flex min-h-screen flex-col items-center justify-center px-6 text-cream">
      <div
        className="text-center transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none"
        style={{
          opacity: shown ? 1 : 0,
          transform: shown ? "translateY(0)" : "translateY(10px)",
        }}
      >
        <p className={`text-xs uppercase tracking-[0.4em] text-gold/80 ${heading}`}>
          The castle in the void
        </p>
        <p
          className={`mt-3 text-3xl font-semibold sm:text-4xl ${heading}`}
          style={{ textShadow: "0 2px 18px rgba(0,0,0,.85), 0 0 24px rgba(227,181,16,.25)" }}
        >
          Entering the castle&hellip;
        </p>
      </div>
    </main>
  );
}
