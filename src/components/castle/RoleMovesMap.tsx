"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { IconLockOpen, IconRefresh, IconSkull } from "@tabler/icons-react";
import { CastleMap, CASTLE_VIEW, type MapArrange, type TokenDecor } from "@/components/castle/CastleMap";
import { placeTokens, type MapMetrics, type TokenKind } from "@/lib/castle";
import { fetchRoleMoves, walkInTurn, type RoleMove } from "@/lib/roleMoves";
import { displayedName } from "@/lib/swaps";
import type { EventSummaryEntry, Player, Room } from "@/lib/types";

// The castle on the "What happened" screen (Matthijs: "when you use your
// ability on someone everyone can see you move towards that person … Dont make
// a line, so if multiple people use their ability on each other the situation
// becomes vague … you also get to see the map with all the changes that
// happened because people did their role").
//
// It plays once, then can be watched again (2026-12-10: "the map first shows
// the starting situation, then one by one the character icons move in order
// based on when they used their ability"):
//   0. everyone where they stood during the role action, as they were then
//      (the killed still alive, prisoners the Game Master freed still in
//      their cells), held still for a moment;
//   1. one at a time, in the order they used their abilities, whoever used
//      one on someone walks over to stand next to them (lib/roleMoves.ts
//      walkInTurn); the one walking has a gold ring. No lines, so a crowd
//      stays a puzzle;
//   2. what came of it, where they stand: the killed fall grey (a skull), the
//      hospitalised get the red cross, the freed lose their bars.
// Only public outcomes show (the night's deaths, hospitalisations and
// freeings — the same list as below the map); swaps, conversions, bombs,
// protection and the like stay hidden. Envy's swap included: everyone shows
// with their own name and face here, and Envy just walks over to the player
// he swapped with. Everyone sees the same scene (seed: room + day).

// The still opening scene before the first walk.
const HOLD_MS = 2200;
// One walk across the castle.
const WALK_MS = 1300;
// From one person setting off to the next.
const TURN_MS = WALK_MS + 700;

function Badge({ children, tone }: { children: ReactNode; tone: "dead" | "freed" }) {
  return (
    <span
      aria-hidden
      className={
        "flex h-[18px] w-[18px] items-center justify-center rounded-full ring-2 ring-[#120a1f] " +
        (tone === "dead" ? "bg-[#3a0d18] text-red-200" : "bg-[#0b3a44] text-soul")
      }
    >
      {children}
    </span>
  );
}

export function RoleMovesMap({
  room,
  players,
  myPlayerId,
  events,
}: {
  room: Room;
  players: Player[];
  myPlayerId: string;
  events: EventSummaryEntry[];
}) {
  const [moves, setMoves] = useState<RoleMove[] | null>(null);
  // The map's token sizes (from CastleMap), to plan every walk ahead.
  const [metrics, setMetrics] = useState<MapMetrics | null>(null);
  // How many walks have played (0 = everyone where they stood).
  const [shown, setShown] = useState(0);
  // The outcomes are on.
  const [outcome, setOutcome] = useState(false);
  // Bumped by "Watch again".
  const [run, setRun] = useState(0);

  // The moves (one retry; without them the map still shows the outcomes).
  useEffect(() => {
    let live = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const load = (tries: number) => {
      void fetchRoleMoves(room.id, myPlayerId).then((ms) => {
        if (!live) return;
        if (ms === null && tries > 0) {
          retry = setTimeout(() => load(tries - 1), 1500);
          return;
        }
        setMoves(ms ?? []);
      });
    };
    load(1);
    return () => {
      live = false;
      clearTimeout(retry);
    };
  }, [room.id, room.day, myPlayerId]);

  // No Envy swap on this map: real names and faces. The swap only shows in
  // Outreach, but this holds whatever the list says: a row showing someone
  // else carries shown_as (their id, set by the room page), so a player's own
  // name is the one on the row that shows them.
  const plainRoom = useMemo(() => ({ ...room, envy_swap_a: null, envy_swap_b: null }), [room]);
  const plain = useMemo(() => {
    const ownName = new Map<string, string>();
    for (const q of players) if (q.shown_as) ownName.set(q.shown_as, q.name);
    return players.map((p) =>
      p.shown_as || ownName.has(p.id)
        ? { ...p, name: ownName.get(p.id) ?? p.name, shown_as: undefined }
        : p
    );
  }, [players]);

  // The night's public outcomes (the list under the map).
  const { killed, hospitalised, freed } = useMemo(() => {
    const of = (type: EventSummaryEntry["type"]) =>
      new Set(events.filter((e) => e.type === type).map((e) => e.target_id));
    return { killed: of("killed"), hospitalised: of("hospitalized"), freed: of("freed") };
  }, [events]);

  // Who was in the castle during the role action: everyone but those who
  // died before it.
  const wasDead = useMemo(
    () => new Set(plain.filter((p) => p.dead && !killed.has(p.id)).map((p) => p.id)),
    [plain, killed]
  );
  // Everyone as they were during the role action. (The whole list goes to the
  // map, so this game's colours stay the same as everywhere else.)
  const before = useMemo(
    () =>
      plain.map((p) => ({
        ...p,
        dead: killed.has(p.id) ? false : p.dead,
        in_hospital: hospitalised.has(p.id) ? false : p.in_hospital,
        in_prison: freed.has(p.id) ? true : p.in_prison,
      })),
    [plain, killed, hospitalised, freed]
  );

  const seed = `${room.id}:${room.day}:moves`;
  const plan = CASTLE_VIEW.plan;

  // Every scene, worked out ahead from the role-action state, so nobody jumps
  // when the outcome lands. scenes[k] = after k walks.
  const planned = useMemo(() => {
    if (!metrics) return null;
    const cast = before.filter((p) => !wasDead.has(p.id));
    const byId = new Map(cast.map((p) => [p.id, p]));
    // The same names the map shows (token widths follow them).
    const nameOf = (id: string) => {
      const p = byId.get(id);
      if (!p) return "";
      return id === myPlayerId ? "You" : displayedName(p, plainRoom, plain, myPlayerId);
    };
    const kindOf = (p: Player): TokenKind =>
      p.in_prison ? "prison" : p.in_hospital ? "hospital" : "free";
    const start = placeTokens(
      cast.map((p) => ({ id: p.id, name: nameOf(p.id), kind: kindOf(p) })),
      seed,
      metrics,
      plan
    );
    // Prisoners and the hospitalised couldn't walk anywhere.
    const fixed = (id: string) => {
      const p = byId.get(id);
      return !!p && (p.in_prison || p.in_hospital);
    };
    return walkInTurn(start, moves ?? [], { fixed, nameOf, m: metrics, plan, seed });
  }, [metrics, before, wasDead, moves, myPlayerId, plainRoom, plain, seed, plan]);

  const ready = moves !== null && planned !== null;
  const total = planned ? planned.scenes.length - 1 : 0;

  // The scene: a still moment to take in where everyone stood, then one walk
  // after another, then the outcome. On a replay everyone first glides back
  // to where they stood.
  useEffect(() => {
    if (!ready) return;
    const hold = run === 0 ? HOLD_MS : WALK_MS + 900;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let k = 1; k <= total; k++) {
      timers.push(setTimeout(() => setShown(k), hold + (k - 1) * TURN_MS));
    }
    const end = total > 0 ? hold + (total - 1) * TURN_MS + WALK_MS + 500 : hold;
    timers.push(setTimeout(() => setOutcome(true), end));
    return () => timers.forEach(clearTimeout);
  }, [ready, total, run]);

  const arrange: MapArrange = (_scatter, m, nameOf) => {
    if (planned) return { placed: planned.scenes[Math.min(shown, total)] };
    // Before the map has measured itself: where everyone stood.
    const cast = before.filter((p) => !wasDead.has(p.id));
    return {
      placed: placeTokens(
        cast.map((p) => ({
          id: p.id,
          name: nameOf(p.id),
          kind: p.in_prison ? "prison" : p.in_hospital ? "hospital" : "free",
        })),
        seed,
        m,
        plan
      ),
    };
  };

  // Who is walking right now wears a gold ring, so the eye can follow them.
  const walking = !outcome && shown > 0 && planned ? planned.walkers[shown - 1] : null;

  const decorate = (p: Player): TokenDecor | undefined => {
    if (!outcome) return p.id === walking ? { active: true } : undefined;
    if (killed.has(p.id))
      return {
        corner: (
          <Badge tone="dead">
            <IconSkull size={12} />
          </Badge>
        ),
      };
    if (freed.has(p.id))
      return {
        corner: (
          <Badge tone="freed">
            <IconLockOpen size={12} />
          </Badge>
        ),
        note: "freed from prison",
      };
    return undefined;
  };

  function replay() {
    setShown(0);
    setOutcome(false);
    setRun((n) => n + 1);
  }

  return (
    <div>
      <CastleMap
        room={plainRoom}
        players={outcome ? plain : before}
        include={(p) => !wasDead.has(p.id)}
        showDead
        myPlayerId={myPlayerId}
        accent="#e3b510"
        canPick={() => false}
        label="The castle after the role action"
        seed={seed}
        arrange={arrange}
        decorate={decorate}
        moveMs={WALK_MS}
        onMetrics={setMetrics}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
        <p className="text-xs text-cream/70">
          Whoever used an ability on someone walks over to them, in the order they used it.
        </p>
        <button
          type="button"
          onClick={replay}
          disabled={!outcome}
          className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-black/30 px-3 py-1 text-xs font-semibold text-gold transition-opacity hover:bg-black/45 disabled:opacity-40"
        >
          <IconRefresh size={14} aria-hidden />
          Watch again
        </button>
      </div>
    </div>
  );
}
