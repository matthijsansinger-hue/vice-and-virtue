// The courtyard map used in Outreach: the artist's chalk plan of the open yard
// beside the Great Hall (public/courtyard-map.webp — the Courtyard of the
// castle map, seen close up, with the Holding Cell and the Dungeons on its
// west side). Every living player stands in it, and the people who are
// talking to each other gather into a huddle, so anyone can see who's
// talking — that's the point of the map.
//
// Same kind of plan as the castle (lib/castle.ts), so tokens, metrics and the
// placement work unchanged. Units are the picture's pixels (1600×1111).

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
  type CastleRoom,
  type MapMetrics,
  type MapPlan,
  type PlacedToken,
  type Rect,
} from "./castle";

const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });

const ZONES: CastleRoom[] = [
  // Everyone free stands anywhere in the yard (round the fountain, down to
  // the rose-garden gate) or on the stairs up to the Great Hall.
  {
    id: "yard",
    name: "Courtyard",
    where: "in the Courtyard",
    kind: "free",
    // (The second rect keeps clear of the wall's rounded north-east corner.)
    spawn: [r(510, 190, 1250, 420), r(1250, 240, 1360, 420), r(665, 420, 1360, 885), r(1045, 885, 1340, 960)],
  },
  { id: "stairs", name: "Great Hall stairs", where: "on the Great Hall stairs", kind: "free", spawn: [r(345, 185, 495, 390)] },
  // Prisoners stay in their cells (bars across their face). There's no
  // infirmary on this map, so the hospitalised stand in the yard with a red
  // cross (CastleMap) and can't walk over to anyone.
  { id: "holding", name: "Holding Cell", where: "in the Holding Cell", kind: "prison", spawn: [r(248, 452, 470, 640)] },
  {
    id: "dungeons",
    name: "Dungeons",
    where: "in the Dungeons",
    kind: "prison",
    // The three cells and the stair down.
    spawn: [r(495, 445, 590, 550), r(495, 565, 630, 680), r(495, 700, 630, 795), r(335, 660, 475, 795)],
  },
];

export const COURTYARD_PLAN: MapPlan = {
  w: 1600,
  h: 1111,
  src: "/courtyard-map.webp?v=1",
  rooms: ZONES,
  keepOff: [
    r(445, 55, 938, 118), // COURTYARD
    r(118, 255, 290, 360), // GREAT HALL
    r(58, 338, 290, 392), // its arrow
    r(258, 500, 452, 592), // HOLDING CELL
    r(676, 745, 968, 795), // DUNGEONS
    r(436, 895, 632, 935), // CELLAR
    r(1148, 835, 1322, 928), // ROSE GARDEN
    r(1120, 220, 1290, 380), // the fountain
  ],
  // The yard is only about a third of the picture, so tokens are drawn
  // smaller than on the castle, and a phone gets a wider map to pan: room for
  // a full game of 20.
  minPx: 760,
  tokenScale: 0.82,
};

// Where people can walk to join a chat: the free floor (yard + stairs), as
// centre regions like the rooms' spawn rects.
export const COURTYARD_WALK: Rect[] = ZONES.filter((z) => z.kind === "free").flatMap((z) => z.spawn);

// ---- Huddles ---------------------------------------------------------------

// One conversation link, from outreach_state (migration 146): `a` wrote first,
// to `b`, at `at`. Never what was said.
export type Talk = { a: string; b: string; at: string };

// Gather the people who are talking. Everyone linked by messages (directly or
// through someone) forms one huddle — but every chat is still one-on-one, so
// each person stands next to the person they're talking to, and the map draws
// one link per chat (never a ring around a "group"). A huddle's anchor stays
// put — a prisoner or a hospitalised player if there is one (they can't walk),
// otherwise whoever was written to first — and the others join chat by chat,
// each walking to the free spot beside their partner nearest to where they
// stood. Nobody who can't walk ever moves: two prisoners talking stay in their
// cells, joined by a longer link. Anyone the huddles land on steps aside. Returns the new positions and
// the chats to draw (one [a, b] per pair).
export function huddle(
  base: PlacedToken[],
  talks: Talk[],
  opts: {
    fixed: (id: string) => boolean;
    nameOf: (id: string) => string;
    m: MapMetrics;
    plan: MapPlan;
    seed: string;
    // Where people can walk to (centre regions: the yard, not the cells).
    area?: Rect[];
  }
): { placed: PlacedToken[]; links: [string, string][] } {
  const { fixed, nameOf, m, plan, seed } = opts;
  const area = opts.area ?? [{ x: 0, y: 0, w: plan.w, h: plan.h }];
  const present = new Set(base.map((t) => t.id));
  const links = talks
    .filter((t) => t.a !== t.b && present.has(t.a) && present.has(t.b))
    .sort((x, y) => x.at.localeCompare(y.at));
  if (links.length === 0) return { placed: base, links: [] };

  // Union-find over the links.
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    let r = id;
    while (parent.get(r) && parent.get(r) !== r) r = parent.get(r)!;
    parent.set(id, r);
    return r;
  };
  for (const { a, b } of links) {
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  }

  // Groups, members in the order they joined the conversation.
  const groupsByRoot = new Map<string, { members: string[]; firstTo: string }>();
  for (const { a, b } of links) {
    const root = find(a);
    let g = groupsByRoot.get(root);
    if (!g) {
      g = { members: [], firstTo: b };
      groupsByRoot.set(root, g);
    }
    for (const id of [b, a]) if (!g.members.includes(id)) g.members.push(id);
  }

  const at = new Map(base.map((t) => [t.id, { ...t }]));
  const sizeOf = (id: string) => tokenSize(nameOf(id), m);
  const boxOf = (id: string): Box => {
    const t = at.get(id)!;
    return { x: t.x, y: t.y, ...sizeOf(id) };
  };
  // A spot someone can stand on: their face on walkable floor (a little
  // slack at the edges) and the whole token on the map.
  const slack = 12;
  const lift = faceLift(m);
  const inside = (b: Box, rects: Rect[]) =>
    inRects(b.x, b.y - lift, rects, slack) &&
    b.x - b.w / 2 >= 0 &&
    b.x + b.w / 2 <= plan.w &&
    b.y - b.h / 2 >= 0 &&
    b.y + b.h / 2 <= plan.h;
  const inMap = (b: Box) => inside(b, area);

  // The space between two people in a chat — room for the link the map draws
  // between them.
  const step = 24 * m.unit;
  // How far out the spots around a partner go, as multiples of "just beside".
  const RADII = [1, 1.2, 1.45, 1.75, 2.1, 2.5, 3, 3.6];
  const rand = rng(hash(seed + ":aside"));
  const labels = keepOffBoxes(plan);

  // The nearest spot to `b` that clears `avoid` (spiralling out), else the
  // least crowded one tried.
  const clearSpot = (b: Box, avoid: Box[], within: Rect[] = area): Box => {
    let best = b;
    let bestScore = -Infinity;
    for (let i = 0; i < 60; i++) {
      const r = 40 + i * 6;
      const ang = rand() * Math.PI * 2;
      const c: Box = { ...b, x: b.x + Math.cos(ang) * r, y: b.y + Math.sin(ang) * r };
      if (!inside(c, within)) continue;
      let score = Infinity;
      for (const o of avoid) score = Math.min(score, gap(c, o));
      if (score > bestScore) {
        best = c;
        bestScore = score;
      }
      if (score >= COMFORT) break;
    }
    return best;
  };

  const groupList = [...groupsByRoot.values()].map((g) => ({
    ...g,
    anchor: g.members.find(fixed) ?? g.firstTo,
  }));

  const huddled: Box[] = [];

  // People who aren't in any chat, where they stand: a newcomer walking over
  // prefers a spot that doesn't push one of them aside.
  const talking = new Set(groupList.flatMap((g) => g.members));
  const idle = base.filter((t) => !talking.has(t.id));
  const bystanders = idle.filter((t) => !fixed(t.id)).map((t) => boxOf(t.id));
  // Prisoners and the hospitalised can't step aside, so nobody stands on them.
  const stuck = idle.filter((t) => fixed(t.id)).map((t) => boxOf(t.id));

  // Walk `id` over to stand beside `host`.
  const joinNextTo = (id: string, host: string) => {
    const a = boxOf(host);
    const me = sizeOf(id);
    const home = at.get(id)!;
    const dx = a.w / 2 + me.w / 2 + step;
    const dy = (a.h + me.h) / 2 + step;
    // Spots around the partner: 16 directions on ever wider ellipses (an
    // ellipse because tokens are taller than wide). The first ellipse just
    // clears the partner's token.
    const spots: { box: Box; ring: number }[] = [];
    RADII.forEach((k, ring) => {
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * 2 * Math.PI;
        spots.push({
          ring,
          box: { x: a.x + Math.cos(t) * dx * k, y: a.y + Math.sin(t) * dy * k, ...me },
        });
      }
    });
    const nearestHome = (list: Box[]) =>
      list.sort(
        (u, v) => Math.hypot(u.x - home.x, u.y - home.y) - Math.hypot(v.x - home.x, v.y - home.y)
      )[0];
    const clearOfChats = spots.filter(
      (sp) =>
        inMap(sp.box) &&
        huddled.every((h) => gap(sp.box, h) >= 0) &&
        stuck.every((h) => gap(sp.box, h) >= 0)
    );
    // As close to the partner as there's room: the nearest ellipse with a
    // free spot. A spot that doesn't push a bystander aside is worth up to two
    // ellipses more (bystanders in a cramped corner have nowhere to go);
    // failing that a bystander steps aside below. Nearest where they stood.
    // No free spot at all — a crowded corner — the nearest clear spot, with
    // the link still joining them.
    let spot: Box;
    if (clearOfChats.length) {
      const ring = Math.min(...clearOfChats.map((sp) => sp.ring));
      const onRing = (r: number) => clearOfChats.filter((sp) => sp.ring === r).map((sp) => sp.box);
      const calmOn = (r: number) =>
        onRing(r).filter((sp) => bystanders.every((o) => gap(sp, o) >= 0));
      const calm = [ring, ring + 1, ring + 2].map(calmOn).find((list) => list.length);
      spot = nearestHome(calm ?? onRing(ring));
    } else {
      spot = clearSpot({ ...me, x: a.x, y: a.y }, [...labels, ...huddled, ...stuck]);
    }
    at.set(id, { ...home, x: spot.x, y: spot.y });
    huddled.push(spot);
  };

  // Everyone in a group joins chat by chat, in the order they started:
  // whoever isn't standing yet walks over to the partner who is.
  const inGroup = new Set<string>();
  const gather = (g: (typeof groupList)[number]) => {
    const standing = new Set([g.anchor]);
    const mine = links.filter((l) => g.members.includes(l.a));
    let moved = true;
    while (moved && standing.size < g.members.length) {
      moved = false;
      for (const { a, b } of mine) {
        if (standing.has(a) === standing.has(b)) continue;
        const [guest, host] = standing.has(a) ? [b, a] : [a, b];
        // Prisoners and the hospitalised stay where they are (their spot is
        // already reserved below); the link reaches them there.
        if (!fixed(guest)) joinNextTo(guest, host);
        standing.add(guest);
        moved = true;
      }
    }
    g.members.forEach((id) => inGroup.add(id));
  };

  // Those who can't walk go first: their spots are reserved, then their
  // visitors gather round them (the corners are small, so they get first
  // pick). Then the other huddles: each anchor steps clear if it stands where
  // someone already is, and its partners gather round it.
  const stays = groupList.filter((g) => fixed(g.anchor));
  const walks = groupList.filter((g) => !fixed(g.anchor));
  // Everyone in a chat who can't walk holds their spot from the start.
  for (const g of groupList) for (const id of g.members) if (fixed(id)) huddled.push(boxOf(id));
  for (const g of stays) gather(g);
  for (const g of walks) {
    let a = boxOf(g.anchor);
    if (huddled.some((h) => gap(a, h) < step) || stuck.some((h) => gap(a, h) < 0)) {
      a = clearSpot(a, [...labels, ...huddled, ...stuck]);
      at.set(g.anchor, { ...at.get(g.anchor)!, x: a.x, y: a.y });
    }
    huddled.push(a);
  }
  for (const g of walks) gather(g);

  // Anyone a huddle landed on steps aside to the nearest clear spot — in
  // their own corner (a prisoner stays at the grates).
  const singles = base.filter((t) => !inGroup.has(t.id));
  for (const t of singles) {
    const me = boxOf(t.id);
    if (huddled.every((h) => gap(me, h) >= 0)) continue;
    const others = singles.filter((o) => o.id !== t.id).map((o) => boxOf(o.id));
    const own = plan.rooms.find((room) => room.id === t.roomId)?.spawn;
    const spot = clearSpot(me, [...labels, ...huddled, ...others], own ?? area);
    at.set(t.id, { ...at.get(t.id)!, x: spot.x, y: spot.y });
  }

  return {
    placed: base.map((t) => at.get(t.id)!),
    links: links.map((l) => [l.a, l.b] as [string, string]),
  };
}
