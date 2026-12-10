// Who went to whom in the role action, for the map on the "What happened"
// screen (EventSummary → RoleMovesMap). Everyone who used an ability on
// someone walks over and stands next to them. No lines are drawn, so when
// several people used abilities on each other the scene stays vague: you see
// who ended up standing together, not who did what to whom.
//
// The moves come from role_moves_today (migration 157; 158 adds when each
// ability was used), which answers only while the room is on that screen.

import {
  COMFORT,
  faceLift,
  gap,
  hash,
  inRects,
  keepOffBoxes,
  rng,
  tokenSize,
  type Box,
  type MapMetrics,
  type MapPlan,
  type PlacedToken,
  type Rect,
} from "./castle";
import { supabase } from "./supabase";

// `a` used an ability on `b` during today's role action, at `t` (ms since the
// epoch; missing before migration 158 or when a time isn't known).
export type RoleMove = { a: string; b: string; t?: number };

// Today's moves, or null when they can't be read (the migration isn't in, or
// the room has moved on).
export async function fetchRoleMoves(roomId: string, viewerId: string): Promise<RoleMove[] | null> {
  const { data, error } = await supabase.rpc("role_moves_today", {
    p_room_id: roomId,
    p_viewer_id: viewerId,
  });
  if (error || !Array.isArray(data)) return null;
  const out: RoleMove[] = [];
  for (const x of data as unknown[]) {
    const mv = x as { a?: unknown; b?: unknown; t?: unknown };
    if (!mv || typeof mv.a !== "string" || typeof mv.b !== "string") continue;
    const t = Number(mv.t);
    out.push(Number.isFinite(t) ? { a: mv.a, b: mv.b, t } : { a: mv.a, b: mv.b });
  }
  return out;
}

const dist = (u: { x: number; y: number }, v: { x: number; y: number }) =>
  Math.hypot(u.x - v.x, u.y - v.y);

// The scene, one walker at a time: scenes[0] is everyone where they stood,
// and each next scene adds one more person walking over to stand next to
// someone they used an ability on. Matthijs: "the map first shows the starting
// situation, then one by one the character icons move in order based on when
// they used their ability".
//
// - Turns go by when each person first used an ability (role_moves' t); ties
//   and unknown times in a seeded order.
// - Someone who used it on several people (Sociability, a sacrifice, Empathy
//   reading two) goes to the one nearest where they stand: you can only stand
//   next to one person.
// - Someone who can't walk (prisoners: the jailed Vengeance; the
//   hospitalised) stays put and gets no turn.
// - Whoever already walked over to someone goes along when that person walks
//   off later (and whoever stands next to them, and so on).
// - Someone who already stands next to their target when their turn comes
//   (two people who used abilities on each other) stays, and that turn makes
//   no scene.
// - Walkers stand on open floor, in their target's room when there's space
//   (castle rooms have walls), never on anyone who is part of the scene or
//   can't step aside; a bystander they land on steps aside within their own
//   room (out of it when it's too full).
//
// Every scene lists the tokens in the order of `base`; walkers[k] is who set
// off in scenes[k + 1].
export function walkInTurn(
  base: PlacedToken[],
  moves: RoleMove[],
  opts: {
    fixed: (id: string) => boolean;
    nameOf: (id: string) => string;
    m: MapMetrics;
    plan: MapPlan;
    seed: string;
  }
): { scenes: PlacedToken[][]; walkers: string[] } {
  const { fixed, nameOf, m, plan, seed } = opts;
  const scenes: PlacedToken[][] = [base.map((t) => ({ ...t }))];
  const walkers: string[] = [];
  const ids = base.map((t) => t.id);
  const onBoard = new Set(ids);
  const rand = rng(hash(seed + ":walk"));

  // Each actor's targets on the map, and when they first used an ability.
  const targetsOf = new Map<string, string[]>();
  const firstAt = new Map<string, number>();
  for (const mv of moves) {
    if (mv.a === mv.b || !onBoard.has(mv.a) || !onBoard.has(mv.b)) continue;
    const list = targetsOf.get(mv.a) ?? [];
    if (!list.includes(mv.b)) list.push(mv.b);
    targetsOf.set(mv.a, list);
    firstAt.set(mv.a, Math.min(firstAt.get(mv.a) ?? Infinity, mv.t ?? Infinity));
  }
  if (targetsOf.size === 0) return { scenes, walkers };
  const involved = new Set<string>();
  for (const [a, bs] of targetsOf) {
    involved.add(a);
    for (const b of bs) involved.add(b);
  }
  const actors = [...targetsOf.keys()].sort();
  const tie = new Map(actors.map((id) => [id, rand()]));
  const turns = actors
    .filter((id) => !fixed(id))
    .sort((u, v) => {
      const fu = firstAt.get(u)!;
      const fv = firstAt.get(v)!;
      if (fu !== fv) {
        if (fu === Infinity) return 1;
        if (fv === Infinity) return -1;
        return fu - fv;
      }
      return tie.get(u)! - tie.get(v)!;
    });

  const at = new Map(base.map((t) => [t.id, { ...t }]));
  const sizeOf = (id: string) => tokenSize(nameOf(id), m);
  const boxOf = (id: string): Box => {
    const t = at.get(id)!;
    return { x: t.x, y: t.y, ...sizeOf(id) };
  };
  // Bystanders: not part of the scene, and free to step aside.
  const bystander = (id: string) => !involved.has(id) && !fixed(id);

  // Open floor: the free rooms' spawn rects (they hold a token's FACE; the
  // name bar hangs below — faceLift).
  const freeRooms = plan.rooms.filter((room) => room.kind === "free");
  const floor: Rect[] = freeRooms.flatMap((room) => room.spawn);
  const lift = faceLift(m);
  const slack = 12;
  const onMap = (b: Box) =>
    b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= plan.w && b.y - b.h / 2 >= 0 && b.y + b.h / 2 <= plan.h;
  const inside = (b: Box, rects: Rect[]) => inRects(b.x, b.y - lift, rects, slack) && onMap(b);
  const roomAt = (b: Box) => freeRooms.find((room) => inRects(b.x, b.y - lift, room.spawn, 0))?.id;
  const labels = keepOffBoxes(plan);

  // Close enough to read as standing together (no line joins them).
  const step = 10 * m.unit;
  const RADII = [1, 1.2, 1.45, 1.75, 2.1, 2.5, 3, 3.6];
  const beside = (id: string, hostId: string) => gap(boxOf(id), boxOf(hostId)) <= step * 2;

  // The nearest spot to `b` clear of `avoid`: rings of 16 spots, widening
  // until one is clear (off the lettering if that ring allows). Else the least
  // crowded spot tried; null when none of them is on the floor at all.
  const clearSpot = (b: Box, avoid: Box[], within: Rect[]): { box: Box; tok: number } | null => {
    let best: Box | null = null;
    let bestTok = -Infinity;
    let bestLab = -Infinity;
    for (let rad = 8; rad <= 520; rad += 8) {
      const turn = rand() * Math.PI * 2;
      for (let i = 0; i < 16; i++) {
        const ang = turn + (i / 16) * 2 * Math.PI;
        const c: Box = { ...b, x: b.x + Math.cos(ang) * rad, y: b.y + Math.sin(ang) * rad * 0.8 };
        if (!inside(c, within)) continue;
        let tok = COMFORT;
        for (const o of avoid) tok = Math.min(tok, gap(c, o));
        let lab = 0;
        for (const l of labels) lab = Math.min(lab, gap(c, l));
        if (tok > bestTok || (tok === bestTok && lab > bestLab)) {
          best = c;
          bestTok = tok;
          bestLab = lab;
        }
      }
      if (bestTok >= COMFORT) break;
    }
    return best ? { box: best, tok: bestTok } : null;
  };

  // Stand `id` next to `hostId`, wherever the host stands now.
  const standBeside = (id: string, hostId: string) => {
    const host = boxOf(hostId);
    const hostRoom = roomAt(host);
    const me = sizeOf(id);
    const from = at.get(id)!;
    const rest = ids.filter((o) => o !== id);
    const hard = rest.filter((o) => !bystander(o)).map(boxOf);
    const soft = rest.filter(bystander).map(boxOf);
    const dx = host.w / 2 + me.w / 2 + step;
    const dy = (host.h + me.h) / 2 + step;
    // Spots around the host: 16 directions on ever wider ellipses (tokens are
    // taller than wide); the first just clears them.
    let best: Box | null = null;
    let bestScore = Infinity;
    for (let ring = 0; ring < RADII.length; ring++) {
      const k = RADII[ring];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 2 * Math.PI;
        const box: Box = { x: host.x + Math.cos(a) * dx * k, y: host.y + Math.sin(a) * dy * k, ...me };
        if (!inside(box, floor)) continue;
        if (!hard.every((o) => gap(box, o) >= 0)) continue;
        // As close as there's room; in the host's own room (not through a
        // wall); not on a bystander; off the room names; then nearest where
        // they stood.
        const score =
          ring +
          (hostRoom && roomAt(box) !== hostRoom ? 2.5 : 0) +
          (soft.every((o) => gap(box, o) >= 0) ? 0 : 2) +
          (labels.every((l) => gap(box, l) >= 0) ? 0 : 0.6) +
          (dist(box, from) / plan.w) * 0.5;
        if (score < bestScore) {
          best = box;
          bestScore = score;
        }
      }
    }
    const spot = best ?? clearSpot({ ...me, x: host.x, y: host.y }, hard, floor)?.box ?? boxOf(id);
    at.set(id, { ...from, x: spot.x, y: spot.y, roomId: roomAt(spot) ?? hostRoom ?? from.roomId });
  };

  // Whom each actor went to (or already stood next to), once their turn came.
  const goalOf = new Map<string, string>();
  for (const id of turns) {
    const from = at.get(id)!;
    const goal = [...targetsOf.get(id)!].sort(
      (u, v) => dist(at.get(u)!, from) - dist(at.get(v)!, from) || u.localeCompare(v)
    )[0];
    goalOf.set(id, goal);
    if (beside(id, goal)) continue;

    standBeside(id, goal);
    const moved = [id];
    const done = new Set([id]);
    // Whoever stood next to someone who just walked goes along.
    const queue = [id];
    while (queue.length) {
      const h = queue.shift()!;
      for (const [f, g] of goalOf) {
        if (g !== h || done.has(f) || fixed(f)) continue;
        standBeside(f, h);
        moved.push(f);
        done.add(f);
        queue.push(f);
      }
    }

    // Anyone they landed on steps aside: within their own room, or out of
    // it when it's too full.
    const landed = moved.map(boxOf);
    for (const b of ids) {
      if (!bystander(b)) continue;
      const mine = boxOf(b);
      if (landed.every((o) => gap(mine, o) >= 0)) continue;
      const t = at.get(b)!;
      const own = plan.rooms.find((room) => room.id === t.roomId)?.spawn ?? floor;
      const avoid = ids.filter((o) => o !== b).map(boxOf);
      let spot = clearSpot(mine, avoid, own);
      if (!spot || spot.tok < 0) {
        const out = clearSpot(mine, avoid, floor);
        if (out && (!spot || out.tok > spot.tok)) spot = out;
      }
      if (!spot) continue;
      at.set(b, { ...t, x: spot.box.x, y: spot.box.y, roomId: roomAt(spot.box) ?? t.roomId });
    }

    scenes.push(base.map((t) => ({ ...at.get(t.id)! })));
    walkers.push(id);
  }
  return { scenes, walkers };
}
