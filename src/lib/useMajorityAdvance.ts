"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import type { Player, Room } from "./types";
import { fireHostAdvance } from "./hostAdvance";
import { pacers, tickRoom } from "./bots";

// Seconds of countdown once a majority has pressed Continue/Proceed.
export const CONTINUE_SECONDS = 10;

// Set (or refresh) the majority-continue countdown deadline on a room — the
// "starting in…" window the host writes once a majority is ready. It MUST
// await the query: a postgrest-js builder is lazy and only sends its request
// when the promise is consumed (the fetch lives inside `.then`). The old
// floating `void supabase…().eq(…)` form never consumed the builder, so under
// the production build the write was silently dropped — phase_ends_at stayed
// null and the game froze waiting on a countdown that never started. Shared by
// every host-advance effect (game_overview / role_action / minigame / outreach).
export async function setContinueDeadline(
  roomId: string,
  seconds: number = CONTINUE_SECONDS
): Promise<void> {
  try {
    await supabase
      .from("rooms")
      .update({
        phase_ends_at: new Date(Date.now() + seconds * 1000).toISOString(),
      })
      .eq("id", roomId);
  } catch {
    // best-effort; the room poll / realtime re-reads phase_ends_at
  }
}

// Majority-continue for a phase. Two rules:
//
// * Continue screens (`autoSeconds` set — results, recaps, the cast, the role
//   reveal, the vote result, victory; 2026-12-04): the screen is open for at
//   most `autoSeconds` — the host's phone writes that clock to phase_ends_at
//   when the screen opens (so everyone sees it) and moves on when it runs out —
//   and more than half pressing Continue moves on AT ONCE. Server rooms run the
//   same rule in vv_srv_continue (migration 153); this hook then only shows the
//   clock.
// * Timed action phases (no `autoSeconds` — role action, Quiz, Outreach,
//   Market): when a majority of the electorate is "ready" (has pressed Done),
//   the host starts a visible 10-second countdown by setting
//   room.phase_ends_at, then advances when it elapses.
// The host can still force either instantly (TopBar Skip).
//
// Stale `ready` from the previous phase is ignored until we've observed
// everyone reset to not-ready at least once (the resetSeen guard) — every
// transition into a majority-continue phase clears `ready`.
export function useMajorityAdvance(opts: {
  room: Room;
  players: Player[];
  myPlayer: Player | null;
  advance: () => void | Promise<void>;
  enabled?: boolean;
  // What marks a player as "ready" (default: their ready flag).
  readyOf?: (p: Player) => boolean;
  // Who counts toward the majority (default: active players).
  electorate?: (players: Player[]) => Player[];
  // The caller has verified the player list is current for this phase (e.g.
  // against a fresh read), so its ready flags can be trusted as they are —
  // for a page that loaded mid-phase and never saw the reset.
  trusted?: boolean;
  // Continue screens: move on by itself after this many seconds, and at once
  // on a majority (see above). Leave unset for the timed action phases.
  autoSeconds?: number;
}) {
  const {
    room,
    players,
    myPlayer,
    advance,
    enabled = true,
    readyOf = (p) => p.ready,
    // Active humans only — bots act instantly and must never set the pace
    // (lib/bots.ts); falls back to the active bots if no human is active.
    electorate = (ps) =>
      pacers(ps.filter((p) => !p.dead && !p.in_prison && !p.in_hospital)),
    trusted = false,
    autoSeconds,
  } = opts;
  const auto = autoSeconds !== undefined;

  const isHost = myPlayer?.is_host ?? false;
  const [now, setNow] = useState(() => Date.now());
  const [resetSeen, setResetSeen] = useState(false);
  // sawReset = we've actually observed this phase's "everyone not-ready" reset
  // (stricter than resetSeen, which also arms on a null deadline). Gates the
  // instant "everyone ready" skip so stale ready carried over from the previous
  // phase can't make a fresh phase skip itself.
  const [sawReset, setSawReset] = useState(false);
  const advancedRef = useRef(false);
  // Continue screens: when the host's own clock for this screen runs out
  // (ms; null = not started). Kept on the host's phone, not read back from
  // phase_ends_at, so a deadline left over from the phase before can never
  // end a fresh screen early.
  const autoAtRef = useRef<number | null>(null);

  // Reset guards whenever the phase changes.
  useEffect(() => {
    setResetSeen(false);
    setSawReset(false);
    advancedRef.current = false;
    autoAtRef.current = null;
  }, [room.phase, room.day]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const voters = electorate(players);
  const total = voters.length;
  const readyCount = voters.filter(readyOf).length;
  const endsAtMs = room.phase_ends_at ? Date.parse(room.phase_ends_at) : null;

  // Arm readiness-trust once it's safe to advance on the raw ready flags:
  // EITHER we've observed this phase's ready-reset land (everyone not-ready),
  // OR there's no pending deadline to prematurely advance against
  // (phase_ends_at is null). The null-deadline branch is what unsticks a
  // client whose FIRST view of the phase already shows players ready — a
  // refresh, a reconnect, or a transition race — which otherwise never sees
  // the all-not-ready state and so blocks the whole table forever (the host
  // drives the advance, so if the host's client never arms, nobody moves).
  // It's safe: with no deadline the host only advances AFTER it sets a fresh
  // 10s countdown on detecting a majority, by which point realtime / the poll
  // has refreshed away any stale ready inherited from a previous phase. Phases
  // that DO inherit a stale (non-null) deadline still fall back to the
  // observe-all-not-ready guard, so that protection is unchanged.
  useEffect(() => {
    const allNotReady = total > 0 && voters.every((p) => !readyOf(p));
    if (allNotReady) setSawReset(true);
    if (total > 0 && (endsAtMs === null || allNotReady)) setResetSeen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players, endsAtMs]);

  const majority = enabled && (resetSeen || trusted) && total > 0 && readyCount * 2 > total;
  // Everyone (100% of the electorate) is ready → advance instantly, skipping the
  // 10s countdown. Gated on sawReset so stale ready from the previous phase
  // can't make a fresh phase skip itself.
  const everyoneReady =
    enabled && (sawReset || trusted) && total > 0 && readyCount === total;

  // Continue screens: more than half pressed Continue → go now. Gated on
  // sawReset (this screen's own presses, not ones left over from before).
  const majorityNow =
    auto && enabled && (sawReset || trusted) && total > 0 && readyCount * 2 > total;

  // Continue screens, host: start the screen's clock when it opens (and again
  // if it closes and reopens, e.g. the vote result after a re-vote).
  useEffect(() => {
    if (!auto) return;
    if (!enabled) {
      autoAtRef.current = null;
      return;
    }
    if (!isHost || autoAtRef.current !== null) return;
    autoAtRef.current = Date.now() + autoSeconds * 1000;
    void setContinueDeadline(room.id, autoSeconds);
  }, [auto, enabled, isHost, room.id, room.phase, room.day, autoSeconds]);

  // Host: start (or shorten to) the 10s countdown once a majority is ready.
  // The guard only skips when a fresh countdown is already running (a deadline
  // in the next ~10s) — a stale deadline already in the past is overwritten.
  useEffect(() => {
    if (auto || !enabled || !isHost || !majority) return;
    if (everyoneReady) return; // everyone ready → advance instantly, no countdown
    if (
      endsAtMs !== null &&
      endsAtMs > Date.now() &&
      endsAtMs - Date.now() <= (CONTINUE_SECONDS + 0.5) * 1000
    ) {
      return; // already counting down
    }
    void setContinueDeadline(room.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, isHost, majority, everyoneReady, endsAtMs, room.id]);

  // Host: advance instantly once EVERYONE is ready (no 10s wait), or — for a
  // partial majority — when the countdown elapses. We require `majority` (not
  // just an elapsed deadline) so an inherited stale phase_ends_at from a
  // previous sub-phase can never auto-advance before anyone has pressed Continue.
  useEffect(() => {
    if (!enabled || !isHost || advancedRef.current) return;
    if (auto) {
      const due = autoAtRef.current !== null && now >= autoAtRef.current;
      if (majorityNow || due) {
        fireHostAdvance({
          ref: advancedRef,
          roomId: room.id,
          phase: room.phase,
          day: room.day,
          run: advance,
        });
      }
      return;
    }
    if (!majority) return;
    if (everyoneReady || (endsAtMs !== null && now >= endsAtMs)) {
      fireHostAdvance({
        ref: advancedRef,
        roomId: room.id,
        phase: room.phase,
        day: room.day,
        run: advance,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, isHost, now, endsAtMs, majority, everyoneReady, auto, majorityNow]);

  // Continue screens in server rooms (public / ranked): the server decides
  // (vv_srv_continue, migration 153), but it only looks every 2–4 s. So the
  // moment a majority is in, or the clock has run out, every phone nudges it
  // (tick_room) — the skip is then as immediate as in a private lobby. The
  // server checks for itself, so a nudge on stale flags can't skip anything.
  const majorityIn = total > 0 && readyCount * 2 > total;
  const clockOut = endsAtMs !== null && now >= endsAtMs;
  const nudgeServer =
    auto && enabled && room.server_hosted && !!myPlayer && (majorityIn || clockOut);
  const myId = myPlayer?.id ?? null;
  useEffect(() => {
    if (!nudgeServer || !myId) return;
    // A tick another phone is already running is skipped server-side, so try
    // again shortly until this screen is gone — a few times at most (a phone
    // whose clock runs ahead mustn't keep nudging; the 4 s presence tick and
    // the server's own 2 s cron still cover it).
    let left = 6;
    const nudge = () => {
      if (left-- <= 0) return;
      void tickRoom(room.id, myId).catch(() => false);
    };
    nudge();
    const t = setInterval(nudge, 1500);
    return () => clearInterval(t);
  }, [nudgeServer, myId, room.id]);

  // The countdown to show. Continue screens: their own clock, shown from the
  // start — but only a deadline within the screen's length, so a long one left
  // over from the phase before (e.g. the vote's) never shows. Timed phases:
  // only once a majority has actually started one — a phase_ends_at inherited
  // from a previous sub-phase (or an already-elapsed deadline) must not look
  // like a pending advance.
  const remainingSec = auto
    ? enabled &&
      endsAtMs !== null &&
      endsAtMs > now &&
      endsAtMs - now <= (autoSeconds + 2) * 1000
      ? Math.max(1, Math.ceil((endsAtMs - now) / 1000))
      : null
    : majority && endsAtMs !== null && endsAtMs > now
      ? Math.max(1, Math.ceil((endsAtMs - now) / 1000))
      : null;

  return { remainingSec, readyCount, total, majority: auto ? majorityNow : majority };
}
