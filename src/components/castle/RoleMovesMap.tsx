"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { IconLockOpen, IconRefresh, IconSkull } from "@tabler/icons-react";
import { CastleMap, CASTLE_VIEW, type MapArrange, type TokenDecor } from "@/components/castle/CastleMap";
import { placeTokens, type TokenKind } from "@/lib/castle";
import { fetchRoleMoves, walkToTargets, type RoleMove } from "@/lib/roleMoves";
import type { EventSummaryEntry, Player, Room } from "@/lib/types";

// The castle on the "What happened" screen (Matthijs: "when you use your
// ability on someone everyone can see you move towards that person … Dont make
// a line, so if multiple people use their ability on each other the situation
// becomes vague … you also get to see the map with all the changes that
// happened because people did their role").
//
// It plays once, then can be watched again:
//   0. everyone where they stood during the role action, as they were then
//      (the killed still alive, prisoners the Game Master freed still in
//      their cells);
//   1. whoever used an ability on someone walks over to stand next to them
//      (lib/roleMoves.ts) — no lines, so a crowd stays a puzzle;
//   2. what came of it, where they stand: the killed fall grey (a skull), the
//      hospitalised get the red cross, the freed lose their bars.
// Only public outcomes show (the night's deaths, hospitalisations and
// freeings — the same list as below the map); swaps, conversions, bombs,
// protection and the like stay hidden. Everyone sees the same scene (seed:
// room + day).

// How long a walk across the castle takes.
const WALK_MS = 1600;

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
  const [stage, setStage] = useState<0 | 1 | 2>(0);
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

  // The scene: a beat to take in where everyone stood, the walk, the
  // outcome. On a replay everyone first glides back to where they stood.
  useEffect(() => {
    if (moves === null) return;
    const start = run === 0 ? 900 : WALK_MS + 400;
    const walk = setTimeout(() => setStage(1), start);
    const outcome = setTimeout(() => setStage(2), start + WALK_MS + 250);
    return () => {
      clearTimeout(walk);
      clearTimeout(outcome);
    };
  }, [moves, run]);

  // The night's public outcomes (the list under the map).
  const { killed, hospitalised, freed } = useMemo(() => {
    const of = (type: EventSummaryEntry["type"]) =>
      new Set(events.filter((e) => e.type === type).map((e) => e.target_id));
    return { killed: of("killed"), hospitalised: of("hospitalized"), freed: of("freed") };
  }, [events]);

  // Who was in the castle during the role action: everyone but those who
  // died before it.
  const wasDead = useMemo(
    () => new Set(players.filter((p) => p.dead && !killed.has(p.id)).map((p) => p.id)),
    [players, killed]
  );
  // Everyone as they were during the role action. (The whole list goes to the
  // map, so this game's colours stay the same as everywhere else.)
  const before = useMemo(
    () =>
      players.map((p) => ({
        ...p,
        dead: killed.has(p.id) ? false : p.dead,
        in_hospital: hospitalised.has(p.id) ? false : p.in_hospital,
        in_prison: freed.has(p.id) ? true : p.in_prison,
      })),
    [players, killed, hospitalised, freed]
  );
  const cast = useMemo(() => before.filter((p) => !wasDead.has(p.id)), [before, wasDead]);
  // Prisoners and the hospitalised couldn't walk anywhere.
  const stuck = useMemo(
    () => new Set(cast.filter((p) => p.in_prison || p.in_hospital).map((p) => p.id)),
    [cast]
  );

  const seed = `${room.id}:${room.day}:moves`;
  const plan = CASTLE_VIEW.plan;
  const kindOf = (p: Player): TokenKind =>
    p.in_prison ? "prison" : p.in_hospital ? "hospital" : "free";
  // Where everyone stood is worked out from the role-action state, at every
  // stage, so nobody jumps when the outcome lands.
  const arrange: MapArrange = (_scatter, m, nameOf) => {
    const start = placeTokens(
      cast.map((p) => ({ id: p.id, name: nameOf(p.id), kind: kindOf(p) })),
      seed,
      m,
      plan
    );
    if (stage === 0 || !moves?.length) return { placed: start };
    return {
      placed: walkToTargets(start, moves, {
        fixed: (id) => stuck.has(id),
        nameOf,
        m,
        plan,
        seed,
      }),
    };
  };

  const decorate = (p: Player): TokenDecor | undefined => {
    if (stage < 2) return undefined;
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
    setStage(0);
    setRun((n) => n + 1);
  }

  return (
    <div>
      <CastleMap
        room={room}
        players={stage === 2 ? players : before}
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
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1">
        <p className="text-xs text-cream/70">
          Whoever used an ability on someone walked over to them.
        </p>
        <button
          type="button"
          onClick={replay}
          disabled={stage < 2}
          className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-black/30 px-3 py-1 text-xs font-semibold text-gold transition-opacity hover:bg-black/45 disabled:opacity-40"
        >
          <IconRefresh size={14} aria-hidden />
          Watch again
        </button>
      </div>
    </div>
  );
}
