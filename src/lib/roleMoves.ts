// Who went to whom in the role action, for the map on the "What happened"
// screen (EventSummary → RoleMovesMap). Everyone who used an ability on
// someone walks over and stands next to them. No lines are drawn, so when
// several people used abilities on each other the scene stays vague: you see
// who ended up standing together, not who did what to whom.
//
// The moves come from role_moves_today (migration 157), which answers only
// while the room is on that screen.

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

// `a` used an ability on `b` during today's role action.
export type RoleMove = { a: string; b: string };

// Today's moves, or null when they can't be read (the migration isn't in, or
// the room has moved on).
export async function fetchRoleMoves(roomId: string, viewerId: string): Promise<RoleMove[] | null> {
  const { data, error } = await supabase.rpc("role_moves_today", {
    p_room_id: roomId,
    p_viewer_id: viewerId,
  });
  if (error || !Array.isArray(data)) return null;
  return (data as unknown[]).filter(
    (x): x is RoleMove =>
      !!x && typeof (x as RoleMove).a === "string" && typeof (x as RoleMove).b === "string"
  );
}

const dist = (u: { x: number; y: number }, v: { x: number; y: number }) =>
  Math.hypot(u.x - v.x, u.y - v.y);

// Walk everyone who used an ability on someone over to stand next to them.
//
// - Someone who used it on several people (Sociability, a sacrifice, Empathy
//   reading two) goes to the one nearest where they stood: you can only stand
//   next to one person.
// - Someone who can't walk (prisoners: the jailed Vengeance; the
//   hospitalised) stays put.
// - When the target walked somewhere too, you follow them there. In a circle
//   (two people who used abilities on each other) one of them stays and the
//   other walks over — which one is down to the seed.
// - Walkers stand on open floor, in their target's room when there's space
//   (castle rooms have walls), never on someone who can't step aside; anyone
//   else they land on steps aside within their own room.
//
// Returns the new positions, in the order of `base`.
export function walkToTargets(
  base: PlacedToken[],
  moves: RoleMove[],
  opts: {
    fixed: (id: string) => boolean;
    nameOf: (id: string) => string;
    m: MapMetrics;
    plan: MapPlan;
    seed: string;
  }
): PlacedToken[] {
  const { fixed, nameOf, m, plan, seed } = opts;
  const home = new Map(base.map((t) => [t.id, t]));
  const rand = rng(hash(seed + ":walk"));

  // Each walker's one destination.
  const goal = new Map<string, string>();
  for (const id of [...new Set(moves.map((mv) => mv.a))].sort()) {
    const from = home.get(id);
    if (!from || fixed(id)) continue;
    const targets = moves
      .filter((mv) => mv.a === id && mv.b !== id && home.has(mv.b))
      .map((mv) => home.get(mv.b)!)
      .sort((u, v) => dist(u, from) - dist(v, from) || u.id.localeCompare(v.id));
    if (targets.length) goal.set(id, targets[0].id);
  }
  if (goal.size === 0) return base;

  // Who walks, in an order where everyone's target is standing in their final
  // spot before they set off. Walkers are taken in a seeded order, so who
  // stays in a circle isn't always the same kind of player.
  const state = new Map<string, "going" | "done">();
  const order: string[] = [];
  const stays = new Set<string>();
  const visit = (id: string) => {
    if (state.get(id) === "done") return;
    state.set(id, "going");
    const to = goal.get(id);
    if (to !== undefined) {
      if (state.get(to) === "going") stays.add(id);
      else visit(to);
    }
    state.set(id, "done");
    order.push(id);
  };
  const starters = [...goal.keys()]
    .map((id) => ({ id, k: rand() }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.id);
  for (const id of starters) visit(id);
  const walking = order.filter((id) => goal.has(id) && !stays.has(id));
  const walks = new Set(walking);

  const at = new Map(base.map((t) => [t.id, { ...t }]));
  const sizeOf = (id: string) => tokenSize(nameOf(id), m);
  const boxOf = (id: string): Box => {
    const t = at.get(id)!;
    return { x: t.x, y: t.y, ...sizeOf(id) };
  };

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

  // Nobody stands on those who stay where they are because they're part of
  // the scene (targets, a circle's anchor) or can't step aside (prisoners,
  // the hospitalised). Everyone else not walking is a bystander: better not
  // to land on them, but they can step aside.
  const targets = new Set(goal.values());
  const solid: Box[] = [];
  const bystanders: string[] = [];
  for (const t of base) {
    if (walks.has(t.id)) continue;
    if (fixed(t.id) || targets.has(t.id) || goal.has(t.id)) solid.push(boxOf(t.id));
    else bystanders.push(t.id);
  }
  const bystanderBoxes = bystanders.map(boxOf);
  const arrived: Box[] = [];

  // Close enough to read as standing together (no line joins them).
  const step = 10 * m.unit;
  const RADII = [1, 1.2, 1.45, 1.75, 2.1, 2.5, 3, 3.6];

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

  for (const id of walking) {
    const hostId = goal.get(id)!;
    const host = boxOf(hostId);
    const hostRoom = roomAt(host);
    const me = sizeOf(id);
    const from = home.get(id)!;
    const dx = host.w / 2 + me.w / 2 + step;
    const dy = (host.h + me.h) / 2 + step;
    // Spots around the target: 16 directions on ever wider ellipses (tokens
    // are taller than wide); the first just clears them.
    let best: Box | null = null;
    let bestScore = Infinity;
    for (let ring = 0; ring < RADII.length; ring++) {
      const k = RADII[ring];
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * 2 * Math.PI;
        const box: Box = { x: host.x + Math.cos(t) * dx * k, y: host.y + Math.sin(t) * dy * k, ...me };
        if (!inside(box, floor)) continue;
        if (!solid.every((o) => gap(box, o) >= 0) || !arrived.every((o) => gap(box, o) >= 0)) continue;
        // As close as there's room; in the target's own room (not through a
        // wall); not on a bystander; off the room names; then nearest where
        // they stood.
        const score =
          ring +
          (hostRoom && roomAt(box) !== hostRoom ? 2.5 : 0) +
          (bystanderBoxes.every((o) => gap(box, o) >= 0) ? 0 : 2) +
          (labels.every((l) => gap(box, l) >= 0) ? 0 : 0.6) +
          (dist(box, from) / plan.w) * 0.5;
        if (score < bestScore) {
          best = box;
          bestScore = score;
        }
      }
    }
    const spot =
      best ?? clearSpot({ ...me, x: host.x, y: host.y }, [...solid, ...arrived], floor)?.box ?? boxOf(id);
    const roomId = roomAt(spot) ?? hostRoom ?? from.roomId;
    at.set(id, { ...from, x: spot.x, y: spot.y, roomId });
    arrived.push(spot);
  }

  // Anyone the walkers landed on steps aside: within their own room, or out
  // of it when it's too full.
  for (const id of bystanders) {
    const mine = boxOf(id);
    if (arrived.every((o) => gap(mine, o) >= 0)) continue;
    const t = at.get(id)!;
    const own = plan.rooms.find((room) => room.id === t.roomId)?.spawn ?? floor;
    const avoid = [...solid, ...arrived, ...bystanders.filter((o) => o !== id).map(boxOf)];
    let spot = clearSpot(mine, avoid, own);
    if (!spot || spot.tok < 0) {
      const out = clearSpot(mine, avoid, floor);
      if (out && (!spot || out.tok > spot.tok)) spot = out;
    }
    if (!spot) continue;
    at.set(id, { ...t, x: spot.box.x, y: spot.box.y, roomId: roomAt(spot.box) ?? t.roomId });
  }

  return base.map((t) => at.get(t.id)!);
}
